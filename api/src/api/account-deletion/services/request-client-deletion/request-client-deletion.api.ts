import type { RequestActor } from '../../../authentication';
import type {
  DeletionPasswordDto,
  DeletionRequestResult,
} from '../../dto/account-deletion.dto';

export type RequestClientDeletionCommand = DeletionPasswordDto;

/** El cliente pide eliminar su cuenta, con su contraseña. */
export abstract class RequestClientDeletionApi {
  abstract execute(
    actor: RequestActor,
    command: RequestClientDeletionCommand,
  ): Promise<DeletionRequestResult>;
}
