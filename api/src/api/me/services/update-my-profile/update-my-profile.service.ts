import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';

import { toClientRecord } from '../../../../domain/smart_calendar/adapters/client';
import {
  ClientEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { PasswordService } from '../../../../providers/password';
import type { RequestActor } from '../../../authentication';
import { SessionService } from '../../../authentication/sessions';
import { OtpSender } from '../../../authentication/otp';
import {
  AuthenticationException,
  BusinessRuleException,
  ErrorCode,
  ResourceConflictException,
  ValidationException,
} from '../../../common/exceptions';
import { toMyProfileView, type MyProfileView } from '../../dto';
import {
  UpdateMyProfileApi,
  UpdateMyProfileCommand,
} from './update-my-profile.api';

@Injectable()
export class UpdateMyProfileService extends UpdateMyProfileApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly otp: OtpSender,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    command: UpdateMyProfileCommand,
  ): Promise<MyProfileView> {
    const client = await this.clients.findOne({
      where: { id: actor.id, business_id: actor.businessId },
    });

    if (!client?.registered_at || client.deleted_at) {
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    if (command.phone !== undefined && command.phone !== client.phone) {
      await this.assertUnique(
        client,
        { phone: command.phone },
        ErrorCode.CLIENT_PHONE_TAKEN,
      );
      client.phone = command.phone;
    }

    const changesEmail =
      command.email !== undefined && command.email !== client.email;

    if (changesEmail && command.email) {
      await this.assertUnique(
        client,
        { email: command.email },
        ErrorCode.CLIENT_EMAIL_TAKEN,
      );
      client.email = command.email;
      // Un correo nuevo vuelve a confirmarse antes de recibir avisos.
      client.email_verified_at = null;
    }

    if (command.name !== undefined) {
      client.name = command.name;
    }

    const changesPassword = command.newPassword !== undefined;

    if (changesPassword) {
      client.password_hash = await this.rotatePassword(
        client.password_hash,
        command,
      );
    }

    const saved = await this.clients.save(client);

    // Una contraseña nueva cierra las sesiones de otros dispositivos; la de
    // quien la cambia sigue abierta.
    if (changesPassword) {
      await this.sessions.revokeAll(
        { kind: ActorKind.CLIENT, id: client.id },
        { except: actor.sessionId },
      );
    }

    if (changesEmail && saved.email) {
      await this.otp.send(
        {
          kind: ActorKind.CLIENT,
          id: saved.id,
          businessId: saved.business_id,
          email: saved.email,
          name: saved.name,
        },
        OtpPurpose.VERIFY_EMAIL,
      );
    }

    return toMyProfileView(toClientRecord(saved));
  }

  private async assertUnique(
    client: ClientEntity,
    field: { phone: string } | { email: string },
    code:
      typeof ErrorCode.CLIENT_PHONE_TAKEN | typeof ErrorCode.CLIENT_EMAIL_TAKEN,
  ): Promise<void> {
    const taken = await this.clients.existsBy({
      business_id: client.business_id,
      id: Not(client.id),
      ...field,
    });

    if (taken) {
      throw new ResourceConflictException(
        code,
        'phone' in field
          ? 'Ya existe otro cliente con ese teléfono.'
          : 'Ya existe otro cliente con ese correo.',
        field,
      );
    }
  }

  /**
   * Cambiar la contraseña exige demostrar que se conoce la actual. Quien no
   * tiene (entra con el código) la pone sin más: ya tiene sesión.
   */
  private async rotatePassword(
    currentHash: string | null,
    command: UpdateMyProfileCommand,
  ): Promise<string> {
    if (currentHash !== null && !command.currentPassword) {
      throw new ValidationException(
        ErrorCode.VALIDATION_FAILED,
        'Indica tu contraseña actual para cambiarla.',
        {
          fields: [
            { key: 'currentPassword', message: 'currentPassword is required' },
          ],
        },
      );
    }

    // 422 y no 401: un 401 haría creer a las apps que la sesión caducó, y
    // tras refrescarla sacarían al cliente por una contraseña mal escrita.
    if (
      !(await this.passwords.verifyIfSet(command.currentPassword, currentHash))
    ) {
      throw new BusinessRuleException(
        ErrorCode.INVALID_CREDENTIALS,
        'La contraseña actual no es correcta.',
      );
    }

    return this.passwords.hash(command.newPassword as string);
  }
}
