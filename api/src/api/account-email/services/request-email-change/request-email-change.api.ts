import type { RequestActor } from '../../../authentication';
import type {
  EmailChangeRequestResult,
  RequestEmailChangeDto,
} from '../../dto/account-email.dto';

export type RequestEmailChangeCommand = RequestEmailChangeDto;

/** El dueño pide entrar con otro correo, con su contraseña; llega un enlace. */
export abstract class RequestEmailChangeApi {
  abstract execute(
    actor: RequestActor,
    command: RequestEmailChangeCommand,
  ): Promise<EmailChangeRequestResult>;
}
