import type { RequestActor } from '../../../authentication';
import type { CreateTableZoneDto, TableZoneView } from '../../dto';

export type CreateTableZoneCommand = CreateTableZoneDto;

/** Crea una zona; sin horario sigue el del restaurante. */
export abstract class CreateTableZoneApi {
  abstract execute(
    actor: RequestActor,
    command: CreateTableZoneCommand,
  ): Promise<TableZoneView>;
}
