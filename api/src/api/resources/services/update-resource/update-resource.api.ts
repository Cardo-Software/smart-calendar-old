import type { RequestActor } from '../../../authentication';
import type { ResourceView, UpdateResourceDto } from '../../dto';

export type UpdateResourceCommand = UpdateResourceDto;

export abstract class UpdateResourceApi {
  abstract execute(
    actor: RequestActor,
    resourceId: string,
    command: UpdateResourceCommand,
  ): Promise<ResourceView>;
}
