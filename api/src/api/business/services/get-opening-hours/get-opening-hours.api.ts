import type { RequestActor } from '../../../authentication';
import type { OpeningHoursView } from '../../dto';

/** El horario del restaurante, tal como lo comparten sus mesas. */
export abstract class GetOpeningHoursApi {
  abstract execute(actor: RequestActor): Promise<OpeningHoursView>;
}
