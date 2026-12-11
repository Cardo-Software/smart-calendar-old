import type { LoginAccountDto } from '../../dto';
import type { AuthSession } from '../../support/auth-session';

export type LoginAccountCommand = LoginAccountDto;

/** Login de las cuentas que administran un negocio (email único global). */
export abstract class LoginAccountApi {
  abstract execute(command: LoginAccountCommand): Promise<AuthSession>;
}
