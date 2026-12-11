import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';

import type { AuthOtpEntity } from '../../../domain/smart_calendar/entities';
import type { ClockService } from '../../../providers/clock';
import { OTP_MAX_ATTEMPTS, OtpCodeService } from './otp-code.service';

const SUBJECT = { kind: 'ACCOUNT' as const, id: 'acc-1', businessId: 'biz-1' };
const EMAIL = 'ana@example.com';

/** Tabla en memoria: entiende lo justo de `IsNull()` para estas pruebas. */
function build() {
  let now = new Date('2026-11-03T10:00:00Z');
  let seq = 0;
  const rows: AuthOtpEntity[] = [];

  const isNullMatch = (value: unknown) =>
    typeof value === 'object' && value !== null && '_type' in value;
  const matches = (row: AuthOtpEntity, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) =>
      isNullMatch(value)
        ? row[key as keyof AuthOtpEntity] === null
        : row[key as keyof AuthOtpEntity] === value,
    );

  const repo = {
    insert: jest.fn(async (data: Partial<AuthOtpEntity>) => {
      seq += 1;
      rows.push({
        id: `otp-${seq}`,
        created_at: new Date(now.getTime() + seq),
        ...data,
      } as AuthOtpEntity);
    }),
    update: jest.fn(
      async (where: Record<string, unknown>, patch: Partial<AuthOtpEntity>) => {
        const hit = rows.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, patch));
        return { affected: hit.length };
      },
    ),
    findOne: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
      const hit = rows
        .filter((row) => matches(row, where))
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
      return hit[0] ?? null;
    }),
  } as unknown as Repository<AuthOtpEntity>;

  const clock = { now: () => now } as unknown as ClockService;
  const config = {
    getOrThrow: () => 'secret-de-prueba',
    get: (_key: string, fallback: string) => fallback,
  } as unknown as ConfigService;

  return {
    service: new OtpCodeService(repo, clock, config),
    rows,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

describe('OtpCodeService', () => {
  it('genera 6 dígitos y sólo guarda su hash', async () => {
    const { service, rows } = build();

    const code = await service.issue(SUBJECT, 'SIGN_IN', EMAIL);

    expect(code).toMatch(/^\d{6}$/);
    expect(rows).toHaveLength(1);
    expect(rows[0].code_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0].code_hash).not.toContain(code);
    expect(rows[0].expires_at.toISOString()).toBe('2026-11-03T10:10:00.000Z');
  });

  it('el código correcto vale una sola vez', async () => {
    const { service } = build();
    const code = await service.issue(SUBJECT, 'SIGN_IN', EMAIL);

    await expect(
      service.consume(SUBJECT, 'SIGN_IN', EMAIL, code),
    ).resolves.toBeUndefined();
    await expect(
      service.consume(SUBJECT, 'SIGN_IN', EMAIL, code),
    ).rejects.toMatchObject({ code: 'OTP_INVALID', status: 422 });
  });

  it('pedir otro anula el anterior', async () => {
    const { service } = build();
    const first = await service.issue(SUBJECT, 'SIGN_IN', EMAIL);
    const second = await service.issue(SUBJECT, 'SIGN_IN', EMAIL);

    if (first !== second) {
      await expect(
        service.consume(SUBJECT, 'SIGN_IN', EMAIL, first),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    }
    await expect(
      service.consume(SUBJECT, 'SIGN_IN', EMAIL, second),
    ).resolves.toBeUndefined();
  });

  it('caduca a los 10 minutos', async () => {
    const { service, advance } = build();
    const code = await service.issue(SUBJECT, 'SIGN_IN', EMAIL);

    advance(10 * 60_000);

    await expect(
      service.consume(SUBJECT, 'SIGN_IN', EMAIL, code),
    ).rejects.toMatchObject({ code: 'OTP_EXPIRED' });
  });

  it(`al ${OTP_MAX_ATTEMPTS}º fallo se anula, aunque luego llegue el bueno`, async () => {
    const { service } = build();
    const code = await service.issue(SUBJECT, 'SIGN_IN', EMAIL);

    for (let attempt = 1; attempt < OTP_MAX_ATTEMPTS; attempt += 1) {
      await expect(
        service.consume(SUBJECT, 'SIGN_IN', EMAIL, wrong(code)),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    }
    await expect(
      service.consume(SUBJECT, 'SIGN_IN', EMAIL, wrong(code)),
    ).rejects.toMatchObject({ code: 'OTP_TOO_MANY_ATTEMPTS' });
    await expect(
      service.consume(SUBJECT, 'SIGN_IN', EMAIL, code),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
  });

  it('un código mandado a otro correo no confirma el actual', async () => {
    const { service } = build();
    const code = await service.issue(SUBJECT, 'VERIFY_EMAIL', 'antes@example.com');

    await expect(
      service.consume(SUBJECT, 'VERIFY_EMAIL', 'ahora@example.com', code),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
  });

  it('un código de entrar no sirve para confirmar el correo del perfil', async () => {
    const { service } = build();
    const code = await service.issue(SUBJECT, 'SIGN_IN', EMAIL);

    await expect(
      service.consume(SUBJECT, 'VERIFY_EMAIL', EMAIL, code),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
  });
});
