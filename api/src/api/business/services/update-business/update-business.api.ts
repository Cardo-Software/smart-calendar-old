import type { RequestActor } from '../../../authentication';
import type { BusinessView, UpdateBusinessDto } from '../../dto';

export type UpdateBusinessCommand = UpdateBusinessDto;

/** Perfil, página pública y recordatorios del negocio del actor. */
export abstract class UpdateBusinessApi {
  abstract execute(
    actor: RequestActor,
    command: UpdateBusinessCommand,
  ): Promise<BusinessView>;
}
