import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';

import {
  AccountEntity,
  AccountRole,
  BusinessEntity,
  BusinessType,
  OtpPurpose,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { PasswordService } from '../../../../providers/password';
import {
  ErrorCode,
  ResourceConflictException,
  ValidationException,
} from '../../../common/exceptions';
import { isValidTimeZone } from '../../../common/time';
import { OtpSender } from '../../otp';
import { slugify, withSuffix } from '../../support/slug';
import {
  SignupBusinessApi,
  SignupBusinessCommand,
  SignupBusinessResult,
} from './signup-business.api';

const DEFAULT_TIMEZONE = 'America/Mexico_City';
const MAX_SLUG_ATTEMPTS = 20;

/** Servicio con el que arranca un restaurante para poder reservar mesa. */
const RESTAURANT_DEFAULT_SERVICE = {
  name: 'Reserva de mesa',
  durationMinutes: 90,
};

@Injectable()
export class SignupBusinessService extends SignupBusinessApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly passwords: PasswordService,
    private readonly otp: OtpSender,
  ) {
    super();
  }

  async execute(command: SignupBusinessCommand): Promise<SignupBusinessResult> {
    const timezone = command.timezone ?? DEFAULT_TIMEZONE;

    if (!isValidTimeZone(timezone)) {
      throw new ValidationException(
        ErrorCode.BUSINESS_TIMEZONE_INVALID,
        'La zona horaria no es válida.',
        { timezone },
      );
    }

    const passwordHash = command.password
      ? await this.passwords.hash(command.password)
      : null;

    const { business, account } = await this.dataSource.transaction(
      async (manager) => {
        await this.assertEmailFree(manager, command.email);
        const slug = await this.resolveSlug(manager, command);

        const business = await manager.save(
          manager.create(BusinessEntity, {
            slug,
            name: command.businessName,
            type: command.businessType,
            timezone,
            address: command.address ?? null,
            phone: command.phone ?? null,
            contact_email: command.email,
            photo: null,
            headline: null,
            description: null,
            google_review_url: null,
            reminders_enabled: true,
            reminder_hours_before: 24,
          }),
        );

        const account = await manager.save(
          manager.create(AccountEntity, {
            business_id: business.id,
            email: command.email,
            password_hash: passwordHash,
            name: command.ownerName,
            role: AccountRole.OWNER,
            email_verified_at: null,
            email_verification_sent_at: null,
          }),
        );

        if (business.type === BusinessType.RESTAURANT) {
          await manager.save(
            manager.create(ServiceEntity, {
              business_id: business.id,
              name: RESTAURANT_DEFAULT_SERVICE.name,
              duration_minutes: RESTAURANT_DEFAULT_SERVICE.durationMinutes,
              price: null,
              archived_at: null,
            }),
          );
        }

        return { business, account };
      },
    );

    // Fuera de la transacción: si el correo falla, el negocio ya existe y el
    // dueño pide otro código desde la misma pantalla o desde el inicio.
    await this.otp.send(
      {
        kind: ActorKind.ACCOUNT,
        id: account.id,
        businessId: business.id,
        email: account.email,
        name: account.name,
      },
      OtpPurpose.SIGN_IN,
    );

    return { verificationRequired: true, email: account.email };
  }

  private async assertEmailFree(
    manager: EntityManager,
    email: string,
  ): Promise<void> {
    if (await manager.existsBy(AccountEntity, { email })) {
      throw new ResourceConflictException(
        ErrorCode.ACCOUNT_EMAIL_TAKEN,
        'Ya existe una cuenta con ese correo. Inicia sesión.',
        { email },
      );
    }
  }

  /**
   * Un slug explícito debe estar libre; uno derivado del nombre se
   * desambigua con sufijo numérico (estetica-luz, estetica-luz-2, ...).
   */
  private async resolveSlug(
    manager: EntityManager,
    command: SignupBusinessCommand,
  ): Promise<string> {
    if (command.slug) {
      if (await manager.existsBy(BusinessEntity, { slug: command.slug })) {
        throw new ResourceConflictException(
          ErrorCode.BUSINESS_SLUG_TAKEN,
          'Esa dirección ya está en uso. Elige otra.',
          { slug: command.slug },
        );
      }

      return command.slug;
    }

    const base = slugify(command.businessName);

    for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt += 1) {
      const candidate = attempt === 1 ? base : withSuffix(base, attempt);

      if (!(await manager.existsBy(BusinessEntity, { slug: candidate }))) {
        return candidate;
      }
    }

    throw new ResourceConflictException(
      ErrorCode.BUSINESS_SLUG_TAKEN,
      'No pudimos generar una dirección libre. Indica una manualmente.',
    );
  }
}
