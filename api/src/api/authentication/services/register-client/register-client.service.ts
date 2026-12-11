import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ClientEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { PasswordService } from '../../../../providers/password';
import {
  ErrorCode,
  ResourceConflictException,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { OtpSender } from '../../otp';
import {
  RegisterClientApi,
  RegisterClientCommand,
  RegisterClientResult,
} from './register-client.api';

@Injectable()
export class RegisterClientService extends RegisterClientApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly passwords: PasswordService,
    private readonly otp: OtpSender,
  ) {
    super();
  }

  async execute(command: RegisterClientCommand): Promise<RegisterClientResult> {
    const business = await this.businesses.execute({ slug: command.slug });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
        { slug: command.slug },
      );
    }

    const passwordHash = command.password
      ? await this.passwords.hash(command.password)
      : null;

    const client = await this.dataSource.transaction(async (manager) => {
      // Un teléfono ya usado se rechaza aunque la ficha no tenga contraseña:
      // enlazar automáticamente permitiría que cualquiera que conozca el
      // número se apropiara de esa ficha y de su historial de reservas.
      const existing = await manager.findOne(ClientEntity, {
        where: { business_id: business.id, phone: command.phone },
        select: ['id'],
      });

      if (existing) {
        throw new ResourceConflictException(
          ErrorCode.CLIENT_ALREADY_REGISTERED,
          'Ya existe una cuenta con ese teléfono. Inicia sesión.',
        );
      }

      await this.assertEmailFree(manager, business.id, command.email);

      return manager.save(
        manager.create(ClientEntity, {
          business_id: business.id,
          name: command.name,
          phone: command.phone,
          email: command.email,
          password_hash: passwordHash,
          // Tiene cuenta cuando mete el código: hasta entonces es una ficha.
          registered_at: null,
          email_verified_at: null,
          email_verification_sent_at: null,
          deleted_at: null,
        }),
      );
    });

    // Fuera de la transacción: si el correo falla, la ficha ya existe y el
    // cliente pide otro código desde la misma pantalla o desde el inicio.
    await this.otp.send(
      {
        kind: ActorKind.CLIENT,
        id: client.id,
        businessId: business.id,
        email: command.email,
        name: client.name,
      },
      OtpPurpose.SIGN_IN,
    );

    return { verificationRequired: true, email: command.email };
  }

  private async assertEmailFree(
    manager: EntityManager,
    businessId: string,
    email: string,
  ): Promise<void> {
    const owner = await manager.findOne(ClientEntity, {
      where: { business_id: businessId, email },
      select: ['id'],
    });

    if (owner) {
      throw new ResourceConflictException(
        ErrorCode.CLIENT_EMAIL_TAKEN,
        'Ya existe una cuenta con ese correo en este negocio.',
        { email },
      );
    }
  }
}
