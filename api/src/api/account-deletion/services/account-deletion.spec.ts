import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';

import type {
  GetBusinessByIdAdapterApi,
  GetBusinessBySlugAdapterApi,
} from '../../../domain/smart_calendar/adapters/business';
import type {
  AccountEntity,
  ClientEntity,
} from '../../../domain/smart_calendar/entities';
import type { MailService } from '../../../providers/mail';
import type { PasswordService } from '../../../providers/password';
import type { RequestActor } from '../../authentication';
import { BUSINESS, OWNER } from '../../../testing/fixtures';
import { AccountDeletionTokenService } from '../support/account-deletion-token.service';
import type { BusinessEraser } from '../support/business-eraser';
import type { ClientEraser } from '../support/client-eraser';
import { ConfirmBusinessDeletionService } from './confirm-business-deletion/confirm-business-deletion.service';
import { ConfirmClientDeletionService } from './confirm-client-deletion/confirm-client-deletion.service';
import { RequestBusinessDeletionService } from './request-business-deletion/request-business-deletion.service';
import { RequestClientDeletionService } from './request-client-deletion/request-client-deletion.service';

const CLIENT_ACTOR: RequestActor = {
  id: 'cli-1',
  kind: 'CLIENT',
  role: 'CLIENT',
  businessId: BUSINESS.id,
  sessionId: 'ses-1',
};

const config = {
  getOrThrow: () => 'secret-de-prueba',
  get: (_key: string, fallback: string) => fallback,
} as unknown as ConfigService;

function shared(mailSent = true) {
  const tokens = new AccountDeletionTokenService(new JwtService({}), config);
  const passwords = {
    verify: jest.fn(async (plain: string) => plain === 'Correcta1!'),
    verifyIfSet: jest.fn(
      async (plain: string | undefined, hash: string | null) =>
        hash === null || plain === 'Correcta1!',
    ),
  } as unknown as PasswordService;
  const mail = {
    send: jest.fn(async () => mailSent),
  } as unknown as MailService;
  const byId = {
    execute: jest.fn(async () => BUSINESS),
  } as unknown as GetBusinessByIdAdapterApi;
  const bySlug = {
    execute: jest.fn(async ({ slug }: { slug: string }) =>
      slug === BUSINESS.slug ? BUSINESS : null,
    ),
  } as unknown as GetBusinessBySlugAdapterApi;

  return { tokens, passwords, mail, byId, bySlug };
}

function clientRepo(client: Partial<ClientEntity>) {
  return {
    findOne: jest.fn(async () => ({
      id: 'cli-1',
      business_id: BUSINESS.id,
      name: 'María',
      email: 'maria@example.com',
      email_verified_at: new Date(),
      password_hash: 'hash-1',
      registered_at: new Date('2026-01-01T00:00:00Z'),
      deleted_at: null,
      ...client,
    })),
  } as unknown as Repository<ClientEntity>;
}

describe('Eliminar la cuenta de un cliente', () => {
  function build(client: Partial<ClientEntity> = {}, mailSent = true) {
    const deps = shared(mailSent);
    const eraser = {
      erase: jest.fn(async () => undefined),
    } as unknown as ClientEraser;
    const clients = clientRepo(client);

    return {
      ...deps,
      eraser,
      request: new RequestClientDeletionService(
        clients,
        deps.byId,
        deps.passwords,
        deps.tokens,
        eraser,
        deps.mail,
        config,
      ),
      confirm: new ConfirmClientDeletionService(
        clients,
        deps.bySlug,
        deps.tokens,
        eraser,
      ),
    };
  }

  it('con correo confirmado, manda el enlace y no borra todavía', async () => {
    const { request, mail, eraser } = build();

    const result = await request.execute(CLIENT_ACTOR, {
      password: 'Correcta1!',
    });

    expect(result).toEqual({
      status: 'EMAIL_SENT',
      email: 'maria@example.com',
    });
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'maria@example.com',
        text: expect.stringContaining(
          `/n/${BUSINESS.slug}/eliminar-cuenta?token=`,
        ),
      }),
    );
    expect(eraser.erase).not.toHaveBeenCalled();
  });

  it('sin correo confirmado, la contraseña basta y se borra ya', async () => {
    const { request, mail, eraser } = build({ email_verified_at: null });

    const result = await request.execute(CLIENT_ACTOR, {
      password: 'Correcta1!',
    });

    expect(result).toEqual({ status: 'DELETED' });
    expect(mail.send).not.toHaveBeenCalled();
    expect(eraser.erase).toHaveBeenCalledWith({
      id: 'cli-1',
      businessId: BUSINESS.id,
      timezone: BUSINESS.timezone,
    });
  });

  it('con la contraseña errónea no hace nada (422, no 401)', async () => {
    const { request, eraser, mail } = build();

    await expect(
      request.execute(CLIENT_ACTOR, { password: 'mala' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 422 });
    expect(eraser.erase).not.toHaveBeenCalled();
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('si el correo no sale, lo dice en vez de fingir', async () => {
    const { request } = build({}, false);

    await expect(
      request.execute(CLIENT_ACTOR, { password: 'Correcta1!' }),
    ).rejects.toMatchObject({ code: 'MAIL_DELIVERY_FAILED' });
  });

  it('el enlace del correo borra la cuenta', async () => {
    const { confirm, tokens, eraser } = build();
    const token = await tokens.issue({
      kind: 'CLIENT',
      id: 'cli-1',
      businessId: BUSINESS.id,
      passwordHash: 'hash-1',
    });

    await confirm.execute({ slug: BUSINESS.slug, token });

    expect(eraser.erase).toHaveBeenCalledTimes(1);
  });

  it('un enlace de antes de cambiar la contraseña ya no vale', async () => {
    const { confirm, tokens, eraser } = build({ password_hash: 'hash-2' });
    const token = await tokens.issue({
      kind: 'CLIENT',
      id: 'cli-1',
      businessId: BUSINESS.id,
      passwordHash: 'hash-1',
    });

    await expect(
      confirm.execute({ slug: BUSINESS.slug, token }),
    ).rejects.toMatchObject({ code: 'ACCOUNT_DELETION_INVALID' });
    expect(eraser.erase).not.toHaveBeenCalled();
  });
});

describe('Eliminar un negocio', () => {
  function build(account: Partial<AccountEntity> = {}) {
    const deps = shared();
    const eraser = {
      erase: jest.fn(async () => undefined),
    } as unknown as BusinessEraser;
    const accounts = {
      findOne: jest.fn(async () => ({
        id: 'acc-1',
        business_id: BUSINESS.id,
        name: 'Luz',
        email: 'luz@example.com',
        role: 'OWNER',
        password_hash: 'hash-1',
        ...account,
      })),
    } as unknown as Repository<AccountEntity>;

    return {
      ...deps,
      eraser,
      request: new RequestBusinessDeletionService(
        accounts,
        deps.byId,
        deps.passwords,
        deps.tokens,
        deps.mail,
        config,
      ),
      confirm: new ConfirmBusinessDeletionService(
        accounts,
        deps.tokens,
        eraser,
      ),
    };
  }

  it('pedirlo sólo manda el enlace al dueño, nunca borra', async () => {
    const { request, mail, eraser } = build();

    const result = await request.execute(OWNER, { password: 'Correcta1!' });

    expect(result).toEqual({ status: 'EMAIL_SENT', email: 'luz@example.com' });
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'luz@example.com',
        text: expect.stringContaining('/eliminar-negocio?token='),
      }),
    );
    expect(eraser.erase).not.toHaveBeenCalled();
  });

  it('el enlace del dueño borra el negocio', async () => {
    const { confirm, tokens, eraser } = build();
    const token = await tokens.issue({
      kind: 'ACCOUNT',
      id: 'acc-1',
      businessId: BUSINESS.id,
      passwordHash: 'hash-1',
    });

    await confirm.execute({ token });

    expect(eraser.erase).toHaveBeenCalledWith(BUSINESS.id);
  });

  it('el enlace de un cliente no borra un negocio', async () => {
    const { confirm, tokens, eraser } = build();
    const token = await tokens.issue({
      kind: 'CLIENT',
      id: 'acc-1',
      businessId: BUSINESS.id,
      passwordHash: 'hash-1',
    });

    await expect(confirm.execute({ token })).rejects.toMatchObject({
      code: 'ACCOUNT_DELETION_INVALID',
    });
    expect(eraser.erase).not.toHaveBeenCalled();
  });

  it('una cuenta que no es dueña no puede borrarlo', async () => {
    const { confirm, tokens, eraser } = build({ role: 'STAFF' });
    const token = await tokens.issue({
      kind: 'ACCOUNT',
      id: 'acc-1',
      businessId: BUSINESS.id,
      passwordHash: 'hash-1',
    });

    await expect(confirm.execute({ token })).rejects.toMatchObject({
      code: 'ACCOUNT_DELETION_INVALID',
    });
    expect(eraser.erase).not.toHaveBeenCalled();
  });
});
