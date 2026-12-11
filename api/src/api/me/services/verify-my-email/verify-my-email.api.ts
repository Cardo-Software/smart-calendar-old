import type { RequestActor } from '../../../authentication';
import type { MyProfileView, VerifyMyEmailDto } from '../../dto';

export type VerifyMyEmailCommand = VerifyMyEmailDto;

/** El código que llegó al correo nuevo del perfil: lo confirma. */
export abstract class VerifyMyEmailApi {
  abstract execute(
    actor: RequestActor,
    command: VerifyMyEmailCommand,
  ): Promise<MyProfileView>;
}
