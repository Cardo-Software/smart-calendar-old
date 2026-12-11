import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { ClientEntity } from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { MailService } from '../../../../providers/mail';
import { PasswordService } from '../../../../providers/password';
import type { RequestActor } from '../../../authentication';
import {
  AuthenticationException,
  BusinessRuleException,
  ErrorCode,
  InternalException,
} from '../../../common/exceptions';
import type { DeletionRequestResult } from '../../dto/account-deletion.dto';
import { buildAccountDeletionMail } from '../../support/account-deletion-mail';
import { AccountDeletionTokenService } from '../../support/account-deletion-token.service';
import { ClientEraser } from '../../support/client-eraser';
import {
  RequestClientDeletionApi,
  RequestClientDeletionCommand,
} from './request-client-deletion.api';

@Injectable()
export class RequestClientDeletionService extends RequestClientDeletionApi {
  private readonly appUrl: string;

  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly passwords: PasswordService,
    private readonly deletionTokens: AccountDeletionTokenService,
    private readonly eraser: ClientEraser,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    super();
    this.appUrl = config.get<string>('APP_PUBLIC_URL', 'http://localhost:4200');
  }

  async execute(
    actor: RequestActor,
    { password }: RequestClientDeletionCommand,
  ): Promise<DeletionRequestResult> {
    const client = await this.clients.findOne({
      where: { id: actor.id, business_id: actor.businessId },
    });
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!client?.registered_at || client.deleted_at || !business) {
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    // 422 y no 401: un 401 haría creer a las apps que la sesión caducó.
    if (!(await this.passwords.verifyIfSet(password, client.password_hash))) {
      throw new BusinessRuleException(
        ErrorCode.INVALID_CREDENTIALS,
        'La contraseña no es correcta.',
      );
    }

    // Sin un correo confirmado no hay a dónde mandar el enlace: la
    // contraseña recién comprobada (o la sesión, si no tiene) es la
    // confirmación.
    if (!client.email || !client.email_verified_at) {
      await this.eraser.erase({
        id: client.id,
        businessId: business.id,
        timezone: business.timezone,
      });
      return { status: 'DELETED' };
    }

    const token = await this.deletionTokens.issue({
      kind: ActorKind.CLIENT,
      id: client.id,
      businessId: business.id,
      passwordHash: client.password_hash,
    });

    const sent = await this.mail.send(
      buildAccountDeletionMail({
        to: client.email,
        name: client.name,
        businessName: business.name,
        confirmUrl: `${this.appUrl}/n/${business.slug}/eliminar-cuenta?token=${token}`,
        ttlMinutes: this.deletionTokens.ttlMinutes,
        audience: 'CLIENT',
      }),
    );

    if (!sent) {
      throw new InternalException(
        ErrorCode.MAIL_DELIVERY_FAILED,
        'No pudimos mandarte el correo para confirmar. Inténtalo de nuevo en unos minutos.',
      );
    }

    return { status: 'EMAIL_SENT', email: client.email };
  }
}
