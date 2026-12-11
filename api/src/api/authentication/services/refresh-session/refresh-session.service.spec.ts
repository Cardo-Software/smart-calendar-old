import type {
  AccountRecord,
  GetAccountByIdAdapterApi,
} from '../../../../domain/smart_calendar/adapters/account';
import type { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { GetClientByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/client';
import type { TokenClaims, TokenService } from '../../../../providers/jwt';
import { BUSINESS, CLIENT } from '../../../../testing/fixtures';
import type { SessionService } from '../../sessions';
import { RefreshSessionService } from './refresh-session.service';

const ACCOUNT: AccountRecord = {
  id: 'acc-1',
  businessId: 'biz-1',
  email: 'ana@example.com',
  name: 'Ana',
  role: 'OWNER',
  hasPassword: true,
};

function build(
  claims: TokenClaims,
  options: {
    account?: AccountRecord | null;
    client?: typeof CLIENT | null;
  } = {},
) {
  const accounts = {
    execute: jest.fn(async () => options.account ?? null),
  } as unknown as GetAccountByIdAdapterApi;
  const clients = {
    execute: jest.fn(async () => options.client ?? null),
  } as unknown as GetClientByIdAdapterApi;
  const businesses = {
    execute: jest.fn(async () => BUSINESS),
  } as unknown as GetBusinessByIdAdapterApi;
  const tokens = {
    verifyRefresh: jest.fn(async () => claims),
  } as unknown as TokenService;
  const sessions = {
    rotate: jest.fn(async () => ({
      accessToken: 'a2',
      refreshToken: 'r2',
      expiresIn: 900,
    })),
  } as unknown as SessionService;

  return {
    service: new RefreshSessionService(
      accounts,
      clients,
      businesses,
      tokens,
      sessions,
    ),
    sessions,
  };
}

describe('RefreshSessionService', () => {
  it('rota los tokens de una cuenta releyéndola de la base', async () => {
    const { service, sessions } = build(
      {
        sub: 'acc-1',
        kind: 'ACCOUNT',
        role: 'OWNER',
        businessId: 'biz-1',
        typ: 'refresh',
        sid: 'ses-1',
        jti: 'tok-1',
      },
      { account: ACCOUNT },
    );

    const session = await service.execute({ refreshToken: 'r' });

    expect(session.accessToken).toBe('a2');
    expect(session.user).toMatchObject({ id: 'acc-1', kind: 'ACCOUNT' });
    expect(sessions.rotate).toHaveBeenCalledWith(
      expect.objectContaining({ sid: 'ses-1', jti: 'tok-1' }),
      expect.objectContaining({ id: 'acc-1', kind: 'ACCOUNT' }),
    );
  });

  it('rota los tokens de un cliente con acceso', async () => {
    const { service } = build(
      {
        sub: 'cli-1',
        kind: 'CLIENT',
        role: 'CLIENT',
        businessId: 'biz-1',
        typ: 'refresh',
        sid: 'ses-1',
        jti: 'tok-1',
      },
      { client: CLIENT },
    );

    const session = await service.execute({ refreshToken: 'r' });

    expect(session.user).toMatchObject({
      id: 'cli-1',
      kind: 'CLIENT',
      role: 'CLIENT',
    });
  });

  it('no rota la sesión si la identidad ya no vale', async () => {
    const { service, sessions } = build({
      sub: 'acc-x',
      kind: 'ACCOUNT',
      role: 'OWNER',
      businessId: 'biz-1',
      typ: 'refresh',
      sid: 'ses-1',
      jti: 'tok-1',
    });

    await expect(service.execute({ refreshToken: 'r' })).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
    expect(sessions.rotate).not.toHaveBeenCalled();
  });

  it('rechaza el refresco si la cuenta ya no existe', async () => {
    const { service } = build({
      sub: 'acc-x',
      kind: 'ACCOUNT',
      role: 'OWNER',
      businessId: 'biz-1',
      typ: 'refresh',
      sid: 'ses-1',
      jti: 'tok-1',
    });

    await expect(service.execute({ refreshToken: 'r' })).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('rechaza el refresco de un cliente al que le quitaron el acceso', async () => {
    const { service } = build(
      {
        sub: 'cli-1',
        kind: 'CLIENT',
        role: 'CLIENT',
        businessId: 'biz-1',
        typ: 'refresh',
        sid: 'ses-1',
        jti: 'tok-1',
      },
      { client: { ...CLIENT, hasAccess: false } },
    );

    await expect(service.execute({ refreshToken: 'r' })).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('rechaza una cuenta cuyo negocio no coincide con el del token', async () => {
    const { service } = build(
      {
        sub: 'acc-1',
        kind: 'ACCOUNT',
        role: 'OWNER',
        businessId: 'biz-1',
        typ: 'refresh',
        sid: 'ses-1',
        jti: 'tok-1',
      },
      { account: { ...ACCOUNT, businessId: 'biz-otro' } },
    );

    await expect(service.execute({ refreshToken: 'r' })).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });
});
