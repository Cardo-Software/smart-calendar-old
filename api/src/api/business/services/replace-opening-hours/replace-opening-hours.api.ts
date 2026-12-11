import type { RequestActor } from '../../../authentication';
import type { OpeningHoursView, ReplaceOpeningHoursDto } from '../../dto';

export type ReplaceOpeningHoursCommand = ReplaceOpeningHoursDto;

/** Guarda el horario del restaurante y lo copia a las mesas que lo siguen. */
export abstract class ReplaceOpeningHoursApi {
  abstract execute(
    actor: RequestActor,
    command: ReplaceOpeningHoursCommand,
  ): Promise<OpeningHoursView>;
}
