import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { AuthenticationException } from '../../api/common/exceptions';
import { TokenService } from './token.service';

function buildConfig(overrides: Record<string, string> = {}): ConfigService {
  const values: Record<string, string> = {
    JWT_SECRET: 'secreto-de-acceso',
    JWT_REFRESH_SECRET: 'secreto-de-refresco',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL: '7d',
    ...overrides,
  };

  return {
    getOrThrow: (key: string) => {
      const value = values[key];
      if (!value) {
        throw new Error(`Falta ${key}`);
      }
      return value;
    },
    get: (key: string, fallback?: string) => values[key] ?? fallback,
  } as unknown as ConfigService;
}

describe('TokenService', () => {
  const subject = {
    id: 'acc-1',
    kind: 'ACCOUNT' as const,
    role: 'OWNER' as const,
    businessId: 'biz-1',
  };
  const session = { sessionId: 'ses-1', tokenId: 'tok-1' };
  let tokens: TokenService;

  beforeEach(() => {
    tokens = new TokenService(new JwtService(), buildConfig());
  });

  it('emite un par de tokens con el TTL de acceso en segundos', async () => {
    const issued = await tokens.issue(subject, session);

    expect(issued.accessToken).toEqual(expect.any(String));
    expect(issued.refreshToken).not.toBe(issued.accessToken);
    expect(issued.expiresIn).toBe(900);
  });

  it('acepta el token de acceso y conserva los claims', async () => {
    const { accessToken } = await tokens.issue(
      {
        id: 'cli-9',
        kind: 'CLIENT',
        role: 'CLIENT',
        businessId: 'biz-1',
      },
      session,
    );

    const claims = await tokens.verifyAccess(accessToken);

    expect(claims).toMatchObject({
      sub: 'cli-9',
      kind: 'CLIENT',
      role: 'CLIENT',
      businessId: 'biz-1',
      typ: 'access',
      sid: 'ses-1',
    });
  });

  it('pone la sesión en ambos tokens y el id del token sólo en el de refresco', async () => {
    const { accessToken, refreshToken } = await tokens.issue(subject, session);

    const access = await tokens.verifyAccess(accessToken);
    const refresh = await tokens.verifyRefresh(refreshToken);

    expect(access.sid).toBe('ses-1');
    expect(access.jti).toBeUndefined();
    expect(refresh).toMatchObject({ sid: 'ses-1', jti: 'tok-1' });
  });

  it('rechaza un token sin sesión, emitido antes de las sesiones revocables', async () => {
    const legacy = await new JwtService().signAsync(
      {
        sub: 'acc-1',
        kind: 'ACCOUNT',
        role: 'OWNER',
        businessId: 'biz-1',
        typ: 'refresh',
      },
      { secret: 'secreto-de-refresco', expiresIn: 60 },
    );

    await expect(tokens.verifyRefresh(legacy)).rejects.toBeInstanceOf(
      AuthenticationException,
    );
  });

  it('rechaza usar un token de refresco como token de acceso', async () => {
    const { refreshToken } = await tokens.issue(subject, session);

    await expect(tokens.verifyAccess(refreshToken)).rejects.toBeInstanceOf(
      AuthenticationException,
    );
  });

  it('rechaza usar un token de acceso para refrescar', async () => {
    const { accessToken } = await tokens.issue(subject, session);

    await expect(tokens.verifyRefresh(accessToken)).rejects.toBeInstanceOf(
      AuthenticationException,
    );
  });

  it('rechaza un token firmado con otro secreto', async () => {
    const otro = new TokenService(
      new JwtService(),
      buildConfig({ JWT_SECRET: 'secreto-ajeno' }),
    );
    const { accessToken } = await otro.issue(subject, session);

    await expect(tokens.verifyAccess(accessToken)).rejects.toBeInstanceOf(
      AuthenticationException,
    );
  });

  it('falla al construirse si un TTL está mal escrito', () => {
    expect(
      () =>
        new TokenService(
          new JwtService(),
          buildConfig({ JWT_ACCESS_TTL: 'quince minutos' }),
        ),
    ).toThrow(/JWT_ACCESS_TTL/);
  });
});
