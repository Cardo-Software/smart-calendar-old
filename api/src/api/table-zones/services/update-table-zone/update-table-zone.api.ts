import type { RequestActor } from '../../../authentication';
import type { TableZoneView, UpdateTableZoneDto } from '../../dto';

export type UpdateTableZoneCommand = UpdateTableZoneDto;

/** Renombra la zona o cambia su horario; sus mesas lo toman al momento. */
export abstract class UpdateTableZoneApi {
  abstract execute(
    actor: RequestActor,
    zoneId: string,
    command: UpdateTableZoneCommand,
  ): Promise<TableZoneView>;
}
