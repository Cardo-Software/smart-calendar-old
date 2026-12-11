import type {
  ConfirmEmailChangeDto,
  EmailChangeResult,
} from '../../dto/account-email.dto';

export type ConfirmEmailChangeCommand = ConfirmEmailChangeDto;

/** Abre el enlace del correo nuevo: la cuenta pasa a iniciar sesión con él. */
export abstract class ConfirmEmailChangeApi {
  abstract execute(
    command: ConfirmEmailChangeCommand,
  ): Promise<EmailChangeResult>;
}
