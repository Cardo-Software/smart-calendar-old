import type { RefreshSessionDto } from '../../dto';
import type { AuthSession } from '../../support/auth-session';

export type RefreshSessionCommand = RefreshSessionDto;

/** Rota el par de tokens a partir de un refresh token válido. */
export abstract class RefreshSessionApi {
  abstract execute(command: RefreshSessionCommand): Promise<AuthSession>;
}
