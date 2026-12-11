import type { SignupBusinessDto } from '../../dto';

export type SignupBusinessCommand = SignupBusinessDto;

/**
 * Lo que responde el alta: no abre sesión. El dueño entra al meter el código
 * que le llega por correo (`/auth/otp/verify`), así nadie da de alta un
 * negocio con un correo ajeno.
 */
export interface SignupBusinessResult {
  verificationRequired: true;
  /** A dónde se mandó el código, para decírselo al usuario. */
  email: string;
}

/** Onboarding: crea el negocio y la cuenta OWNER y manda el código. */
export abstract class SignupBusinessApi {
  abstract execute(
    command: SignupBusinessCommand,
  ): Promise<SignupBusinessResult>;
}
