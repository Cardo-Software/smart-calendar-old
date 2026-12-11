import type { RequestActor } from '../../../authentication';
import type { ServiceView, UpdateServiceDto } from '../../dto';

export type UpdateServiceCommand = UpdateServiceDto;

export abstract class UpdateServiceApi {
  abstract execute(
    actor: RequestActor,
    serviceId: string,
    command: UpdateServiceCommand,
  ): Promise<ServiceView>;
}
