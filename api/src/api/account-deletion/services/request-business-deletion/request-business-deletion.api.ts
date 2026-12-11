import type { RequestActor } from '../../../authentication';
import type {
  DeletionPasswordDto,
  DeletionRequestResult,
} from '../../dto/account-deletion.dto';

export type RequestBusinessDeletionCommand = DeletionPasswordDto;

/** El dueño pide eliminar su negocio, con su contraseña; llega un enlace. */
export abstract class RequestBusinessDeletionApi {
  abstract execute(
    actor: RequestActor,
    command: RequestBusinessDeletionCommand,
  ): Promise<DeletionRequestResult>;
}
