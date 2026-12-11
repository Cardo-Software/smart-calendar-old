import type { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type {
  ClientCredentialsRecord,
  GetClientCredentialsAdapterApi,
} from '../../../../domain/smart_calendar/adapters/client';
import type { SessionService } from '../../sessions';
import type { PasswordService } from '../../../../providers/password';
import { BUSINESS, CLIENT } from '../../../../testing/fixtures';
import { LoginClientService } from './login-client.service';

const CREDENTIALS: ClientCredentialsRecord = {
  ...CLIENT,
  passwordHash: 'hash',
};

function build(client: ClientCredentialsRecord | null) {
  const businesses = {
    execute: jest.fn(async ({ slug }: { slug: string }) =>
      slug === BUSINESS.slug ? BUSINESS : null,
    ),
  } as unknown as GetBusinessBySlugAdapterApi;
  const clients = {
    execute: jest.fn(async () => client),
  } as unknown as GetClientCredentialsAdapterApi;
  const passwords = {
    verify: jest.fn(async (plain: string) => plain === 'correcta'),
    verifyAgainstDummy: jest.fn(async () => undefined),
  };
  const sessions = {
    start: jest.fn(async () => ({
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 900,
    })),
  } as unknown as SessionService;

  return {
    service: new LoginClientService(
      businesses,
      clients,
      passwords as unknown as PasswordService,
      sessions,
    ),
    clients,
    passwords,
  };
}

describe('LoginClientService', () => {
  it('abre sesión buscando la ficha dentro del negocio del slug', async () => {
    const { service, clients } = build(CREDENTIALS);

    const session = await service.execute({
      slug: 'estetica-luz',
      email: 'maria@example.com',
      password: 'correcta',
    });

    expect(clients.execute).toHaveBeenCalledWith({
      businessId: 'biz-1',
      email: 'maria@example.com',
    });
    expect(session.user).toMatchObject({ id: 'cli-1', role: 'CLIENT' });
  });

  it('un cliente sin contraseña (entra con el código) no entra así y no revela que existe', async () => {
    const { service, passwords } = build({
      ...CREDENTIALS,
      passwordHash: null,
    });

    await expect(
      service.execute({
        slug: 'estetica-luz',
        email: 'maria@example.com',
        password: 'x',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(passwords.verifyAgainstDummy).toHaveBeenCalled();
  });

  it('una ficha de mostrador no entra aunque tenga un hash antiguo', async () => {
    const { service, passwords } = build({ ...CREDENTIALS, hasAccess: false });

    await expect(
      service.execute({
        slug: 'estetica-luz',
        email: 'maria@example.com',
        password: 'correcta',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(passwords.verify).not.toHaveBeenCalled();
  });

  it('rechaza la contraseña incorrecta', async () => {
    const { service } = build(CREDENTIALS);

    await expect(
      service.execute({
        slug: 'estetica-luz',
        email: 'maria@example.com',
        password: 'mala',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('responde 404 si el negocio no existe', async () => {
    const { service } = build(CREDENTIALS);

    await expect(
      service.execute({ slug: 'nadie', email: 'x@example.com', password: 'y' }),
    ).rejects.toMatchObject({ code: 'BUSINESS_NOT_FOUND' });
  });
});
