import type { RequestActor } from '../../../authentication';
import type { CreateServiceDto, ServiceView } from '../../dto';

export type CreateServiceCommand = CreateServiceDto;

export abstract class CreateServiceApi {
  abstract execute(
    actor: RequestActor,
    command: CreateServiceCommand,
  ): Promise<ServiceView>;
}
