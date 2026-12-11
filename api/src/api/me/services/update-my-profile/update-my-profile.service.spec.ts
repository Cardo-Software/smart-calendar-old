import type { Repository } from 'typeorm';

import type { ClientEntity } from '../../../../domain/smart_calendar/entities';
import type { PasswordService } from '../../../../providers/password';
import type { RequestActor } from '../../../authentication';
import type { SessionService } from '../../../authentication/sessions';
import type { OtpSender } from '../../../authentication/otp';
import { UpdateMyProfileService } from './update-my-profile.service';

const ACTOR: RequestActor = {
  id: 'cli-1',
  kind: 'CLIENT',
  role: 'CLIENT',
  businessId: 'biz-1',
  sessionId: 'ses-actual',
};

function build(passwordHash: string | null = 'hash-viejo') {
  const clients = {
    findOne: jest.fn(async () => ({
      id: 'cli-1',
      business_id: 'biz-1',
      name: 'María',
      phone: '5512345678',
      email: 'maria@example.com',
      password_hash: passwordHash,
      registered_at: new Date('2026-08-01T10:00:00Z'),
      email_verified_at: new Date('2026-09-01T10:00:00Z'),
      deleted_at: null,
    })),
    existsBy: jest.fn(async () => false),
    save: jest.fn(async (client: ClientEntity) => client),
  } as unknown as Repository<ClientEntity>;
  const passwords = {
    verifyIfSet: jest.fn(
      async (plain: string | undefined, hash: string | null) =>
        hash === null || plain === 'Actual123!',
    ),
    hash: jest.fn(async (plain: string) => `hashed:${plain}`),
  } as unknown as PasswordService;
  const sessions = {
    revokeAll: jest.fn(async () => undefined),
  } as unknown as SessionService;

  const verification = {
    send: jest.fn(async () => undefined),
  } as unknown as OtpSender;

  return {
    service: new UpdateMyProfileService(
      clients,
      passwords,
      sessions,
      verification,
    ),
    clients,
    sessions,
    verification,
  };
}

describe('UpdateMyProfileService', () => {
  it('cambiar la contraseña cierra las demás sesiones y deja abierta la actual', async () => {
    const { service, clients, sessions } = build();

    await service.execute(ACTOR, {
      currentPassword: 'Actual123!',
      newPassword: 'Nueva1234!',
    });

    expect(clients.save).toHaveBeenCalledWith(
      expect.objectContaining({ password_hash: 'hashed:Nueva1234!' }),
    );
    expect(sessions.revokeAll).toHaveBeenCalledWith(
      { kind: 'CLIENT', id: 'cli-1' },
      { except: 'ses-actual' },
    );
  });

  it('sin contraseña (entra con el código) la pone sin pedir la actual', async () => {
    const { service, clients } = build(null);

    const view = await service.execute(ACTOR, { newPassword: 'Nueva1234!' });

    expect(clients.save).toHaveBeenCalledWith(
      expect.objectContaining({ password_hash: 'hashed:Nueva1234!' }),
    );
    expect(view.hasPassword).toBe(true);
  });

  it('con contraseña, cambiarla sin la actual es un error de validación', async () => {
    const { service, clients } = build();

    await expect(
      service.execute(ACTOR, { newPassword: 'Nueva1234!' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(clients.save).not.toHaveBeenCalled();
  });

  it('cambiar sólo el nombre no toca las sesiones', async () => {
    const { service, sessions } = build();

    await service.execute(ACTOR, { name: 'María José' });

    expect(sessions.revokeAll).not.toHaveBeenCalled();
  });

  it('con la contraseña actual errónea no cambia nada ni cierra sesiones', async () => {
    const { service, clients, sessions } = build();

    await expect(
      service.execute(ACTOR, {
        currentPassword: 'mala',
        newPassword: 'Nueva1234!',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(clients.save).not.toHaveBeenCalled();
    expect(sessions.revokeAll).not.toHaveBeenCalled();
  });

  it('cambiar el correo lo deja sin confirmar y manda un código al nuevo', async () => {
    const { service, clients, verification } = build();

    const view = await service.execute(ACTOR, { email: 'nuevo@example.com' });

    expect(clients.save).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'nuevo@example.com',
        email_verified_at: null,
      }),
    );
    expect(verification.send).toHaveBeenCalledWith(
      {
        kind: 'CLIENT',
        id: 'cli-1',
        businessId: 'biz-1',
        email: 'nuevo@example.com',
        name: 'María',
      },
      'VERIFY_EMAIL',
    );
    expect(view.emailVerified).toBe(false);
  });

  it('guardar el mismo correo no lo vuelve a pedir', async () => {
    const { service, verification } = build();

    const view = await service.execute(ACTOR, { email: 'maria@example.com' });

    expect(verification.send).not.toHaveBeenCalled();
    expect(view.emailVerified).toBe(true);
  });

  it('una contraseña actual errónea es un 422, no un 401 que cerraría la sesión', async () => {
    const { service } = build();

    await expect(
      service.execute(ACTOR, {
        currentPassword: 'mala',
        newPassword: 'Nueva1234!',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 422 });
  });
});
