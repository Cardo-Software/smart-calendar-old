import type { VerifyOtpDto } from '../../dto';
import type { AuthSession } from '../../support/auth-session';

export interface VerifyClientOtpCommand extends VerifyOtpDto {
  slug: string;
}

/**
 * El código del correo del cliente: confirma su correo, le da cuenta si aún
 * no la tenía (registro recién hecho, o ficha de mostrador con correo) y
 * abre sesión.
 */
export abstract class VerifyClientOtpApi {
  abstract execute(command: VerifyClientOtpCommand): Promise<AuthSession>;
}
