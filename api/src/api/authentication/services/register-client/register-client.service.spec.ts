import type { DataSource, EntityManager } from 'typeorm';

import type { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { ClientEntity } from '../../../../domain/smart_calendar/entities';
import type { OtpSender } from '../../otp';
import type { PasswordService } from '../../../../providers/password';
import { BUSINESS } from '../../../../testing/fixtures';
import { RegisterClientService } from './register-client.service';

function build(
  existing: Partial<ClientEntity> | null,
  emailOwnerId: string | null = null,
) {
  const saved: Partial<ClientEntity>[] = [];
  const manager = {
    findOne: jest.fn(
      async (_entity: unknown, options: { where: Record<string, unknown> }) => {
        if ('phone' in options.where) return existing;
        if ('email' in options.where)
          return emailOwnerId ? { id: emailOwnerId } : null;
        return null;
      },
    ),
    create: jest.fn((_entity: unknown, data: Partial<ClientEntity>) => data),
    save: jest.fn(async (data: Partial<ClientEntity>) => {
      const row = { id: data.id ?? 'cli-new', ...data };
      saved.push(row);
      return row;
    }),
  } as unknown as EntityManager;
  const dataSource = {
    transaction: jest.fn(async (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
    ),
  } as unknown as DataSource;
  const businesses = {
    execute: jest.fn(async ({ slug }: { slug: string }) =>
      slug === BUSINESS.slug ? BUSINESS : null,
    ),
  } as unknown as GetBusinessBySlugAdapterApi;
  const passwords = {
    hash: jest.fn(async () => 'hashed'),
  } as unknown as PasswordService;
  const verification = {
    send: jest.fn(async () => undefined),
  } as unknown as OtpSender;

  return {
    service: new RegisterClientService(
      dataSource,
      businesses,
      passwords,
      verification,
    ),
    saved,
    verification,
  };
}

const command = {
  slug: 'estetica-luz',
  name: 'María',
  phone: '5512345678',
  email: 'maria@example.com',
  password: 'Cliente1!',
};

describe('RegisterClientService', () => {
  it('crea la ficha dentro del negocio y manda el código, sin abrir sesión', async () => {
    const { service, saved, verification } = build(null);

    const result = await service.execute(command);

    expect(saved[0]).toMatchObject({
      business_id: 'biz-1',
      phone: '5512345678',
      email: 'maria@example.com',
      password_hash: 'hashed',
      registered_at: null,
      email_verified_at: null,
    });
    expect(verification.send).toHaveBeenCalledWith(
      {
        kind: 'CLIENT',
        id: 'cli-new',
        businessId: 'biz-1',
        email: 'maria@example.com',
        name: 'María',
      },
      'SIGN_IN',
    );
    expect(result).toEqual({
      verificationRequired: true,
      email: 'maria@example.com',
    });
    expect(result).not.toHaveProperty('accessToken');
  });

  it('sin contraseña crea la ficha para entrar sólo con el código', async () => {
    const { service, saved } = build(null);

    await service.execute({ ...command, password: undefined });

    expect(saved[0]).toMatchObject({ password_hash: null });
  });

  it('NO adopta una ficha sin contraseña: conocer el teléfono no da acceso a su historial', async () => {
    const desk = {
      id: 'cli-desk',
      business_id: 'biz-1',
      name: 'Mari',
      phone: '5512345678',
      email: null,
      password_hash: null,
    };
    const { service, saved } = build(desk);

    await expect(service.execute(command)).rejects.toMatchObject({
      code: 'CLIENT_ALREADY_REGISTERED',
    });
    expect(saved).toHaveLength(0);
  });

  it('rechaza el teléfono si ya tiene cuenta con contraseña', async () => {
    const { service } = build({ id: 'cli-1', password_hash: 'ya' });

    await expect(service.execute(command)).rejects.toMatchObject({
      code: 'CLIENT_ALREADY_REGISTERED',
    });
  });

  it('rechaza un correo que ya usa OTRO cliente del negocio', async () => {
    const { service } = build(null, 'cli-otro');

    await expect(service.execute(command)).rejects.toMatchObject({
      code: 'CLIENT_EMAIL_TAKEN',
    });
  });

  it('responde 404 si el negocio no existe', async () => {
    const { service } = build(null);

    await expect(
      service.execute({ ...command, slug: 'nadie' }),
    ).rejects.toMatchObject({
      code: 'BUSINESS_NOT_FOUND',
    });
  });
});
