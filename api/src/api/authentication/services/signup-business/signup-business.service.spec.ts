import type { DataSource, EntityManager } from 'typeorm';

import {
  AccountEntity,
  BusinessEntity,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import type { PasswordService } from '../../../../providers/password';
import {
  ResourceConflictException,
  ValidationException,
} from '../../../common/exceptions';
import type { OtpSender } from '../../otp';
import { SignupBusinessService } from './signup-business.service';

/**
 * Manager en memoria: registra lo guardado por entidad y responde a
 * `existsBy` con lo que el test decide.
 */
function fakeManager(taken: { emails?: string[]; slugs?: string[] } = {}) {
  const saved: { entity: unknown; data: Record<string, unknown> }[] = [];

  const manager = {
    existsBy: jest.fn(
      async (entity: unknown, where: Record<string, unknown>) => {
        if (entity === AccountEntity)
          return (taken.emails ?? []).includes(where['email'] as string);
        if (entity === BusinessEntity)
          return (taken.slugs ?? []).includes(where['slug'] as string);
        return false;
      },
    ),
    create: jest.fn((entity: unknown, data: Record<string, unknown>) => ({
      entity,
      data,
    })),
    save: jest.fn(
      async (draft: { entity: unknown; data: Record<string, unknown> }) => {
        const row = { id: `${saved.length + 1}`, ...draft.data };
        saved.push({ entity: draft.entity, data: row });
        return row;
      },
    ),
  };

  return { manager: manager as unknown as EntityManager, saved };
}

function build(taken?: { emails?: string[]; slugs?: string[] }) {
  const { manager, saved } = fakeManager(taken);
  const dataSource = {
    transaction: jest.fn(async (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
    ),
  } as unknown as DataSource;
  const passwords = {
    hash: jest.fn(async () => 'hashed'),
  } as unknown as PasswordService;
  const verification = {
    send: jest.fn(async () => undefined),
  } as unknown as OtpSender;

  return {
    service: new SignupBusinessService(dataSource, passwords, verification),
    saved,
    verification,
  };
}

const command = {
  businessName: 'Estética Luz & Sol',
  businessType: 'SALON' as const,
  ownerName: 'Ana',
  email: 'ana@example.com',
  password: 'Secreta1!',
};

describe('SignupBusinessService', () => {
  it('crea negocio + cuenta OWNER sin confirmar y le manda el código, sin abrir sesión', async () => {
    const { service, saved, verification } = build();

    const result = await service.execute(command);

    const business = saved.find((row) => row.entity === BusinessEntity)?.data;
    const account = saved.find((row) => row.entity === AccountEntity)?.data;

    expect(business).toMatchObject({
      slug: 'estetica-luz-sol',
      type: 'SALON',
      timezone: 'America/Mexico_City',
      reminder_hours_before: 24,
    });
    expect(account).toMatchObject({
      email: 'ana@example.com',
      role: 'OWNER',
      password_hash: 'hashed',
      email_verified_at: null,
    });
    expect(verification.send).toHaveBeenCalledWith(
      {
        kind: 'ACCOUNT',
        id: account?.['id'],
        businessId: business?.['id'],
        email: 'ana@example.com',
        name: 'Ana',
      },
      'SIGN_IN',
    );
    expect(result).toEqual({
      verificationRequired: true,
      email: 'ana@example.com',
    });
    expect(result).not.toHaveProperty('accessToken');
  });

  it('sin contraseña crea la cuenta para entrar sólo con el código', async () => {
    const { service, saved } = build();

    await service.execute({ ...command, password: undefined });

    const account = saved.find((row) => row.entity === AccountEntity)?.data;
    expect(account).toMatchObject({ password_hash: null });
  });

  it('desambigua el slug derivado con sufijo cuando ya existe', async () => {
    const { service, saved } = build({
      slugs: ['estetica-luz-sol', 'estetica-luz-sol-2'],
    });

    await service.execute(command);

    expect(
      saved.find((row) => row.entity === BusinessEntity)?.data['slug'],
    ).toBe('estetica-luz-sol-3');
  });

  it('rechaza un slug explícito ocupado en vez de inventar otro', async () => {
    const { service } = build({ slugs: ['mi-spa'] });

    await expect(
      service.execute({ ...command, slug: 'mi-spa' }),
    ).rejects.toMatchObject({
      code: 'BUSINESS_SLUG_TAKEN',
    });
  });

  it('rechaza un correo de cuenta ya registrado', async () => {
    const { service } = build({ emails: ['ana@example.com'] });

    await expect(service.execute(command)).rejects.toBeInstanceOf(
      ResourceConflictException,
    );
  });

  it('rechaza una zona horaria desconocida antes de tocar la base', async () => {
    const { service, saved } = build();

    await expect(
      service.execute({ ...command, timezone: 'Marte/Olympus' }),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(saved).toHaveLength(0);
  });

  it('un restaurante arranca con el servicio "Reserva de mesa"', async () => {
    const { service, saved } = build();

    await service.execute({ ...command, businessType: 'RESTAURANT' });

    expect(
      saved.find((row) => row.entity === ServiceEntity)?.data,
    ).toMatchObject({
      name: 'Reserva de mesa',
      duration_minutes: 90,
    });
  });

  it('una estética no recibe servicios por defecto', async () => {
    const { service, saved } = build();

    await service.execute(command);

    expect(saved.some((row) => row.entity === ServiceEntity)).toBe(false);
  });
});
