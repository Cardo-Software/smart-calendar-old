import type { VerifyOtpDto } from '../../dto';
import type { AuthSession } from '../../support/auth-session';

export type VerifyAccountOtpCommand = VerifyOtpDto;

/**
 * El código del correo del dueño: confirma el correo (si aún no lo estaba,
 * como tras el alta) y abre sesión.
 */
export abstract class VerifyAccountOtpApi {
  abstract execute(command: VerifyAccountOtpCommand): Promise<AuthSession>;
}
