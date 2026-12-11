import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';

import type { GetBusinessByIdAdapterApi } from '../../../domain/smart_calendar/adapters/business';
import type { AccountEntity } from '../../../domain/smart_calendar/entities';
import type { ClockService } from '../../../providers/clock';
import type { MailService } from '../../../providers/mail';
import type { PasswordService } from '../../../providers/password';
import { BUSINESS, OWNER } from '../../../testing/fixtures';
import { EmailChangeTokenService } from '../support/email-change-token.service';
import { ConfirmEmailChangeService } from './confirm-email-change/confirm-email-change.service';
import { RequestEmailChangeService } from './request-email-change/request-email-change.service';

const NOW = new Date('2026-10-26T18:00:00.000Z');

const config = {
  getOrThrow: () => 'secret-de-prueba',
  get: (_key: string, fallback: string) => fallback,
} as unknown as ConfigService;

/** Una cuenta en memoria: `update` la cambia y `existsBy` mira las demás. */
function accountsRepo(
  account: Partial<AccountEntity> = {},
  otherEmails: string[] = [],
) {
  const row = {
    id: OWNER.id,
    business_id: BUSINESS.id,
    name: 'Ana',
    email: 'antes@example.com',
    password_hash: 'hash-1',
    email_verified_at: new Date('2026-01-01T00:00:00.000Z'),
    ...account,
  };

  return {
    row,
    repo: {
      findOne: jest.fn(async () => row),
      existsBy: jest.fn(async ({ email }: { email: string }) =>
        otherEmails.includes(email),
      ),
      update: jest.fn(
        async (_where: unknown, patch: Partial<AccountEntity>) => {
          Object.assign(row, patch);
        },
      ),
    } as unknown as Repository<AccountEntity>,
  };
}

function build(
  options: {
    account?: Partial<AccountEntity>;
    otherEmails?: string[];
    mailSent?: boolean;
  } = {},
) {
  const tokens = new EmailChangeTokenService(new JwtService({}), config);
  const { row, repo } = accountsRepo(options.account, options.otherEmails);
  const passwords = {
    verify: jest.fn(async (plain: string) => plain === 'Correcta1!'),
    verifyIfSet: jest.fn(
      async (plain: string | undefined, hash: string | null) =>
        hash === null || plain === 'Correcta1!',
    ),
  } as unknown as PasswordService;
  const mail = {
    send: jest.fn(async () => options.mailSent ?? true),
  } as unknown as MailService;
  const businesses = {
    execute: jest.fn(async () => BUSINESS),
  } as unknown as GetBusinessByIdAdapterApi;
  const clock = { now: () => NOW } as unknown as ClockService;

  return {
    row,
    repo,
    mail,
    tokens,
    request: new RequestEmailChangeService(
      repo,
      businesses,
      passwords,
      tokens,
      mail,
      config,
    ),
    confirm: new ConfirmEmailChangeService(
      repo,
      businesses,
      tokens,
      mail,
      clock,
    ),
  };
}

/** Saca el token del enlace del correo que se mandó. */
function tokenFrom(mail: MailService): string {
  const [[sent]] = (mail.send as jest.Mock).mock.calls as [[{ text: string }]];
  const match = /cambiar-correo\?token=(\S+)/.exec(sent.text);

  if (!match) {
    throw new Error('El correo no trae el enlace');
  }

  return match[1];
}

describe('Cambiar el correo con el que el dueño inicia sesión', () => {
  it('sin contraseña (entra con el código) lo pide sin ella y el enlace vale', async () => {
    const { request, confirm, mail, row } = build({
      account: { password_hash: null },
    });

    await request.execute(OWNER, { email: 'nuevo@example.com' });
    await confirm.execute({ token: tokenFrom(mail) });

    expect(row.email).toBe('nuevo@example.com');
  });

  it('manda el enlace al correo nuevo y no cambia nada todavía', async () => {
    const { request, mail, row, repo } = build();

    const result = await request.execute(OWNER, {
      email: 'nuevo@example.com',
      password: 'Correcta1!',
    });

    expect(result).toEqual({
      status: 'EMAIL_SENT',
      email: 'nuevo@example.com',
    });
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'nuevo@example.com',
        text: expect.stringContaining('/cambiar-correo?token='),
      }),
    );
    expect(repo.update).not.toHaveBeenCalled();
    expect(row.email).toBe('antes@example.com');
  });

  it('con la contraseña errónea no manda nada (422, no 401)', async () => {
    const { request, mail } = build();

    await expect(
      request.execute(OWNER, {
        email: 'nuevo@example.com',
        password: 'Mala1!',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 422 });
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('rechaza el mismo correo y uno que ya usa otra cuenta', async () => {
    const { request } = build({ otherEmails: ['ocupado@example.com'] });

    await expect(
      request.execute(OWNER, {
        email: 'antes@example.com',
        password: 'Correcta1!',
      }),
    ).rejects.toMatchObject({ code: 'ACCOUNT_EMAIL_UNCHANGED' });
    await expect(
      request.execute(OWNER, {
        email: 'ocupado@example.com',
        password: 'Correcta1!',
      }),
    ).rejects.toMatchObject({ code: 'ACCOUNT_EMAIL_TAKEN' });
  });

  it('si el correo no sale, lo dice en vez de fingir que llegó', async () => {
    const { request } = build({ mailSent: false });

    await expect(
      request.execute(OWNER, {
        email: 'nuevo@example.com',
        password: 'Correcta1!',
      }),
    ).rejects.toMatchObject({ code: 'MAIL_DELIVERY_FAILED' });
  });

  it('el enlace cambia el correo, lo da por confirmado y avisa al anterior', async () => {
    const { request, confirm, mail, row } = build();
    await request.execute(OWNER, {
      email: 'nuevo@example.com',
      password: 'Correcta1!',
    });

    const result = await confirm.execute({ token: tokenFrom(mail) });

    expect(result).toEqual({
      accountId: OWNER.id,
      email: 'nuevo@example.com',
    });
    expect(row.email).toBe('nuevo@example.com');
    expect(row.email_verified_at).toEqual(NOW);
    expect(mail.send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        to: 'antes@example.com',
        text: expect.stringContaining('nuevo@example.com'),
      }),
    );
  });

  it('abrir el enlace dos veces no vuelve a cambiar ni a avisar', async () => {
    const { request, confirm, mail, repo } = build();
    await request.execute(OWNER, {
      email: 'nuevo@example.com',
      password: 'Correcta1!',
    });
    const token = tokenFrom(mail);

    await confirm.execute({ token });
    await confirm.execute({ token });

    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(mail.send).toHaveBeenCalledTimes(2);
  });

  it('tras cambiar la contraseña, el enlace ya no sirve', async () => {
    const { request, confirm, mail, row } = build();
    await request.execute(OWNER, {
      email: 'nuevo@example.com',
      password: 'Correcta1!',
    });
    row.password_hash = 'hash-2';

    await expect(
      confirm.execute({ token: tokenFrom(mail) }),
    ).rejects.toMatchObject({
      code: 'EMAIL_CHANGE_INVALID',
    });
    expect(row.email).toBe('antes@example.com');
  });

  it('si otra cuenta tomó el correo mientras tanto, no lo pisa', async () => {
    const { request, confirm, mail, row, repo } = build();
    await request.execute(OWNER, {
      email: 'nuevo@example.com',
      password: 'Correcta1!',
    });
    (repo.existsBy as jest.Mock).mockResolvedValueOnce(true);

    await expect(
      confirm.execute({ token: tokenFrom(mail) }),
    ).rejects.toMatchObject({
      code: 'ACCOUNT_EMAIL_TAKEN',
    });
    expect(row.email).toBe('antes@example.com');
  });

  it('otro tipo de enlace firmado no sirve para cambiar el correo', async () => {
    const { confirm } = build();
    const foreign = await new JwtService({}).signAsync(
      { sub: OWNER.id, typ: 'account-deletion' },
      { secret: 'secret-de-prueba' },
    );

    await expect(confirm.execute({ token: foreign })).rejects.toMatchObject({
      code: 'EMAIL_CHANGE_INVALID',
    });
  });
});
