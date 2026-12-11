import type { RequestActor } from '../../../authentication';
import type { ChangeAccountPasswordDto } from '../../dto/account-password.dto';

export type ChangeAccountPasswordCommand = ChangeAccountPasswordDto;

/** El dueño pone su primera contraseña o cambia la que tenía. */
export abstract class ChangeAccountPasswordApi {
  abstract execute(
    actor: RequestActor,
    command: ChangeAccountPasswordCommand,
  ): Promise<void>;
}
