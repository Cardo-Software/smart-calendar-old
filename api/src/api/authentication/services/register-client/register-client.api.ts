import type { RegisterClientDto } from '../../dto';

export interface RegisterClientCommand extends RegisterClientDto {
  slug: string;
}

/**
 * Lo que responde el registro: no abre sesión. El cliente entra al meter el
 * código que le llega por correo (`/public/:slug/auth/otp/verify`).
 */
export interface RegisterClientResult {
  verificationRequired: true;
  /** A dónde se mandó el código, para decírselo al usuario. */
  email: string;
}

/** Alta del cliente dentro de un negocio: crea la ficha y manda el código. */
export abstract class RegisterClientApi {
  abstract execute(
    command: RegisterClientCommand,
  ): Promise<RegisterClientResult>;
}
