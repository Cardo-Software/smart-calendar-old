import type { LoginClientDto } from '../../dto';
import type { AuthSession } from '../../support/auth-session';

export interface LoginClientCommand extends LoginClientDto {
  /** Slug del negocio en cuya página está el cliente. */
  slug: string;
}

/** Login del cliente dentro de un negocio (ADR 0003). */
export abstract class LoginClientApi {
  abstract execute(command: LoginClientCommand): Promise<AuthSession>;
}
