import type { RequestActor } from '../../../authentication';
import type { CreateResourceDto, ResourceView } from '../../dto';

export type CreateResourceCommand = CreateResourceDto;

export abstract class CreateResourceApi {
  abstract execute(
    actor: RequestActor,
    command: CreateResourceCommand,
  ): Promise<ResourceView>;
}
