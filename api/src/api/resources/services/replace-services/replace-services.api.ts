import type { RequestActor } from '../../../authentication';
import type { ReplaceResourceServicesDto } from '../../dto';

export type ReplaceResourceServicesCommand = ReplaceResourceServicesDto;

/** Sustituye los servicios que ofrece el recurso. Devuelve los ids finales. */
export abstract class ReplaceResourceServicesApi {
  abstract execute(
    actor: RequestActor,
    resourceId: string,
    command: ReplaceResourceServicesCommand,
  ): Promise<string[]>;
}
