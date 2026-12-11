import type { Repository } from 'typeorm';

import type { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { ClientEntity } from '../../../../domain/smart_calendar/entities';
import type { ClockService } from '../../../../providers/clock';
import { BUSINESS } from '../../../../testing/fixtures';
import { OtpCodeService } from '../../otp';
import type { SessionService } from '../../sessions';
import { VerifyClientOtpService } from './verify-client-otp.service';

const NOW = new Date('2026-11-03T10:00:00Z');

function build(
  client: Partial<ClientEntity> | null,
  consume: () => Promise<void> = async () => undefined,
) {
  const clients = {
    findOne: jest.fn(async () =>
      client
        ? {
            id: 'cli-1',
            business_id: 'biz-1',
            name: 'María',
            phone: '5512345678',
            email: 'maria@example.com',
            password_hash: null,
            registered_at: null,
            email_verified_at: null,
            deleted_at: null,
            ...client,
          }
        : null,
    ),
    update: jest.fn(async () => undefined),
  } as unknown as Repository<ClientEntity>;
  const businesses = {
    execute: jest.fn(async ({ slug }: { slug: string }) =>
      slug === BUSINESS.slug ? BUSINESS : null,
    ),
  } as unknown as GetBusinessBySlugAdapterApi;
  const codes = { consume: jest.fn(consume) } as unknown as OtpCodeService;
  const sessions = {
    start: jest.fn(async () => ({
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 900,
    })),
  } as unknown as SessionService;
  const clock = { now: () => NOW } as unknown as ClockService;

  return {
    service: new VerifyClientOtpService(
      clients,
      businesses,
      codes,
      sessions,
      clock,
    ),
    clients,
    codes,
    sessions,
  };
}

const command = {
  slug: 'estetica-luz',
  email: 'maria@example.com',
  code: '123456',
};

describe('VerifyClientOtpService', () => {
  it('tras registrarse: confirma el correo, le da cuenta y abre sesión', async () => {
    const { service, clients, codes, sessions } = build({});

    const session = await service.execute(command);

    expect(codes.consume).toHaveBeenCalledWith(
      { kind: 'CLIENT', id: 'cli-1' },
      'SIGN_IN',
      'maria@example.com',
      '123456',
    );
    expect(clients.update).toHaveBeenCalledWith(
      { id: 'cli-1' },
      { email_verified_at: NOW, registered_at: NOW },
    );
    expect(sessions.start).toHaveBeenCalledWith({
      id: 'cli-1',
      kind: 'CLIENT',
      role: 'CLIENT',
      businessId: 'biz-1',
    });
    expect(session.user).toMatchObject({
      id: 'cli-1',
      role: 'CLIENT',
      hasPassword: false,
    });
  });

  it('un cliente que ya tenía cuenta conserva sus fechas', async () => {
    const before = new Date('2026-01-01T00:00:00Z');
    const { service, clients } = build({
      registered_at: before,
      email_verified_at: before,
    });

    await service.execute(command);

    expect(clients.update).toHaveBeenCalledWith(
      { id: 'cli-1' },
      { email_verified_at: before, registered_at: before },
    );
  });

  it('un código erróneo no abre sesión', async () => {
    const { service, sessions, clients } = build({}, async () => {
      throw OtpCodeService.invalid();
    });

    await expect(service.execute(command)).rejects.toMatchObject({
      code: 'OTP_INVALID',
    });
    expect(clients.update).not.toHaveBeenCalled();
    expect(sessions.start).not.toHaveBeenCalled();
  });

  it('un correo sin ficha responde igual que un código erróneo', async () => {
    const { service, codes } = build(null);

    await expect(service.execute(command)).rejects.toMatchObject({
      code: 'OTP_INVALID',
    });
    expect(codes.consume).not.toHaveBeenCalled();
  });

  it('responde 404 si el negocio no existe', async () => {
    const { service } = build({});

    await expect(
      service.execute({ ...command, slug: 'nadie' }),
    ).rejects.toMatchObject({ code: 'BUSINESS_NOT_FOUND' });
  });
});
