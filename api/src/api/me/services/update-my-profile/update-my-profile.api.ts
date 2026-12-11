import type { RequestActor } from '../../../authentication';
import type { MyProfileView, UpdateMyProfileDto } from '../../dto';

export type UpdateMyProfileCommand = UpdateMyProfileDto;

export abstract class UpdateMyProfileApi {
  abstract execute(
    actor: RequestActor,
    command: UpdateMyProfileCommand,
  ): Promise<MyProfileView>;
}
