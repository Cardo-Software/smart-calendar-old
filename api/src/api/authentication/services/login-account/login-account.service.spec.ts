import type {
  AccountCredentialsRecord,
  GetAccountByEmailAdapterApi,
} from '../../../../domain/smart_calendar/adapters/account';
import type { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { SessionService } from '../../sessions';
import type { PasswordService } from '../../../../providers/password';
import { BUSINESS } from '../../../../testing/fixtures';
import { AuthenticationException } from '../../../common/exceptions';
import { LoginAccountService } from './login-account.service';

const ACCOUNT: AccountCredentialsRecord = {
  id: 'acc-1',
  businessId: 'biz-1',
  email: 'ana@example.com',
  name: 'Ana',
  role: 'OWNER',
  hasPassword: true,
  passwordHash: 'hash',
  emailVerified: true,
};

function build(account: AccountCredentialsRecord | null = ACCOUNT) {
  const accounts = {
    execute: jest.fn(async () => account),
  } as unknown as GetAccountByEmailAdapterApi;
  const businesses = {
    execute: jest.fn(async () => BUSINESS),
  } as unknown as GetBusinessByIdAdapterApi;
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
    service: new LoginAccountService(
      accounts,
      businesses,
      passwords as unknown as PasswordService,
      sessions,
    ),
    passwords,
    sessions,
  };
}

describe('LoginAccountService', () => {
  it('abre sesión con el negocio incluido y sin exponer el hash', async () => {
    const { service, sessions } = build();

    const session = await service.execute({
      email: 'ana@example.com',
      password: 'correcta',
    });

    expect(session.business).toMatchObject({
      slug: 'estetica-luz',
      type: 'SALON',
    });
    expect(session.user).toEqual({
      id: 'acc-1',
      kind: 'ACCOUNT',
      role: 'OWNER',
      name: 'Ana',
      email: 'ana@example.com',
      hasPassword: true,
    });
    expect(JSON.stringify(session)).not.toContain('hash');
    expect(sessions.start).toHaveBeenCalledWith({
      id: 'acc-1',
      kind: 'ACCOUNT',
      role: 'OWNER',
      businessId: 'biz-1',
    });
  });

  it('rechaza la contraseña incorrecta con el mismo código que un correo inexistente', async () => {
    const { service } = build();

    await expect(
      service.execute({ email: 'ana@example.com', password: 'mala' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('no abre sesión a una cuenta sin el correo confirmado', async () => {
    const { service, sessions } = build({ ...ACCOUNT, emailVerified: false });

    await expect(
      service.execute({ email: 'ana@example.com', password: 'correcta' }),
    ).rejects.toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
      parameters: { email: 'ana@example.com' },
    });
    expect(sessions.start).not.toHaveBeenCalled();
  });

  it('a una cuenta sin confirmar con contraseña errónea no le dice que existe', async () => {
    const { service } = build({ ...ACCOUNT, emailVerified: false });

    await expect(
      service.execute({ email: 'ana@example.com', password: 'mala' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('con un correo desconocido compara contra el hash señuelo para no filtrar tiempos', async () => {
    const { service, passwords } = build(null);

    await expect(
      service.execute({ email: 'nadie@example.com', password: 'x' }),
    ).rejects.toBeInstanceOf(AuthenticationException);
    expect(passwords.verifyAgainstDummy).toHaveBeenCalledWith('x');
    expect(passwords.verify).not.toHaveBeenCalled();
  });

  it('una cuenta sin contraseña (entra con el código) no entra así y no revela que existe', async () => {
    const { service } = build({ ...ACCOUNT, passwordHash: null, hasPassword: false });

    await expect(
      service.execute({ email: 'ana@example.com', password: 'correcta' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });
});
