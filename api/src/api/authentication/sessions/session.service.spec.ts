import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { FindOperator, type Repository } from 'typeorm';

import type { AuthSessionEntity } from '../../../domain/smart_calendar/entities';
import type { ClockService } from '../../../providers/clock';
import { TokenService, type TokenSubject } from '../../../providers/jwt';
import { ROTATION_GRACE_MS, SessionService } from './session.service';

type Row = Omit<AuthSessionEntity, 'created_at' | 'updated_at'>;

/** Igualdad simple más los operadores que usa el servicio. */
function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = row[key as keyof Row];

    if (expected instanceof FindOperator) {
      switch (expected.type) {
        case 'isNull':
          return actual === null;
        case 'not':
          return actual !== expected.value;
        case 'lessThan':
          return actual !== null && (actual as Date) < expected.value;
        default:
          throw new Error(`Operador sin doble: ${expected.type}`);
      }
    }

    return actual === expected;
  });
}

/** Repositorio en memoria de `auth_session`. */
function fakeRepository(rows: Row[]) {
  return {
    insert: jest.fn(async (row: Row) => {
      rows.push({ ...row });
    }),
    findOne: jest.fn(async ({ where }: { where: { id: string } }) => {
      const row = rows.find((candidate) => candidate.id === where.id);
      return row ? { ...row } : null;
    }),
    update: jest.fn(
      async (where: Record<string, unknown>, patch: Partial<Row>) => {
        const hit = rows.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, patch));
        return { affected: hit.length };
      },
    ),
    delete: jest.fn(async (where: Record<string, unknown>) => {
      const before = rows.length;
      const kept = rows.filter((row) => !matches(row, where));
      rows.splice(0, rows.length, ...kept);
      return { affected: before - kept.length };
    }),
  };
}

function buildConfig(): ConfigService {
  const values: Record<string, string> = {
    JWT_SECRET: 'secreto-de-acceso',
    JWT_REFRESH_SECRET: 'secreto-de-refresco',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL: '7d',
  };

  return {
    getOrThrow: (key: string) => values[key],
    get: (key: string, fallback?: string) => values[key] ?? fallback,
  } as unknown as ConfigService;
}

const ANA: TokenSubject = {
  id: 'acc-1',
  kind: 'ACCOUNT',
  role: 'OWNER',
  businessId: 'biz-1',
};

function build() {
  const rows: Row[] = [];
  const repository = fakeRepository(rows);
  const tokens = new TokenService(new JwtService(), buildConfig());
  const clock = { current: new Date('2026-10-09T15:00:00Z') };
  const clockService = { now: () => clock.current } as unknown as ClockService;
  const service = new SessionService(
    repository as unknown as Repository<AuthSessionEntity>,
    tokens,
    clockService,
  );

  /** Lo que hace el refresco: verificar el token y rotar la sesión. */
  const refresh = async (refreshToken: string, subject = ANA) =>
    service.rotate(await tokens.verifyRefresh(refreshToken), subject);

  const advance = (ms: number) => {
    clock.current = new Date(clock.current.getTime() + ms);
  };

  return { service, tokens, rows, refresh, advance };
}

describe('SessionService', () => {
  it('abre una sesión por login con su id y el del token en los claims', async () => {
    const { service, tokens, rows } = build();

    const issued = await service.start(ANA);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      business_id: 'biz-1',
      subject_kind: 'ACCOUNT',
      subject_id: 'acc-1',
      revoked_at: null,
      expires_at: new Date('2026-10-16T15:00:00Z'),
    });
    await expect(
      tokens.verifyRefresh(issued.refreshToken),
    ).resolves.toMatchObject({ sid: rows[0].id, jti: rows[0].token_id });
    await expect(
      tokens.verifyAccess(issued.accessToken),
    ).resolves.toMatchObject({
      sid: rows[0].id,
    });
  });

  it('al refrescar cambia el token vigente y alarga la sesión', async () => {
    const { service, tokens, rows, refresh, advance } = build();
    const first = await service.start(ANA);
    const firstJti = rows[0].token_id;
    advance(60_000);

    const second = await refresh(first.refreshToken);

    const claims = await tokens.verifyRefresh(second.refreshToken);
    expect(claims.jti).not.toBe(firstJti);
    expect(rows[0]).toMatchObject({
      token_id: claims.jti,
      previous_token_id: firstJti,
      expires_at: new Date('2026-10-16T15:01:00Z'),
    });
  });

  it('dos refrescos casi a la vez con el mismo token no tumban la sesión', async () => {
    const { service, tokens, rows, refresh, advance } = build();
    const first = await service.start(ANA);
    await refresh(first.refreshToken);
    advance(ROTATION_GRACE_MS - 1_000);

    const late = await refresh(first.refreshToken);

    expect(rows[0].revoked_at).toBeNull();
    await expect(
      tokens.verifyRefresh(late.refreshToken),
    ).resolves.toMatchObject({
      jti: rows[0].token_id,
    });
  });

  it('un token ya rotado fuera de la gracia es un robo: revoca la sesión entera', async () => {
    const { service, rows, refresh, advance } = build();
    const first = await service.start(ANA);
    const second = await refresh(first.refreshToken);
    advance(ROTATION_GRACE_MS + 1_000);

    await expect(refresh(first.refreshToken)).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
    expect(rows[0].revoked_at).not.toBeNull();
    // También deja fuera a quien tenía el token bueno: no se sabe quién es quién.
    await expect(refresh(second.refreshToken)).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('cerrar sesión deja inservible su token de refresco', async () => {
    const { service, rows, refresh } = build();
    const issued = await service.start(ANA);

    await service.end(issued.refreshToken);

    expect(rows[0].revoked_at).not.toBeNull();
    await expect(refresh(issued.refreshToken)).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('cerrar sesión con un token inválido no falla', async () => {
    const { service } = build();

    await expect(service.end('no-es-un-token')).resolves.toBeUndefined();
  });

  it('rechaza una sesión caducada', async () => {
    const { service, refresh, advance } = build();
    const issued = await service.start(ANA);
    advance(8 * 24 * 60 * 60 * 1000);

    // El JWT se firmó con el reloj real y aún vale: lo que caduca es la fila.
    await expect(refresh(issued.refreshToken)).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('no rota la sesión de otra persona aunque el token sea válido', async () => {
    const { service, refresh } = build();
    const issued = await service.start(ANA);

    await expect(
      refresh(issued.refreshToken, { ...ANA, id: 'acc-2' }),
    ).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
  });

  it('revocar todas menos la actual deja abierta sólo esa', async () => {
    const { service, rows, tokens } = build();
    const mine = await service.start(ANA);
    await service.start(ANA);
    await service.start({ ...ANA, id: 'acc-2' });
    const { sid } = await tokens.verifyAccess(mine.accessToken);

    await service.revokeAll({ kind: 'ACCOUNT', id: 'acc-1' }, { except: sid });

    expect(
      rows.map((row) => [row.subject_id, row.revoked_at === null]),
    ).toEqual([
      ['acc-1', true],
      ['acc-1', false],
      ['acc-2', true],
    ]);
  });

  it('la purga borra las caducadas y las revocadas hace más de una semana', async () => {
    const { service, rows, advance } = build();
    const old = await service.start(ANA);
    await service.end(old.refreshToken);
    advance(8 * 24 * 60 * 60 * 1000);
    await service.start(ANA);

    await service.purge();

    expect(rows).toHaveLength(1);
    expect(rows[0].revoked_at).toBeNull();
  });
});
