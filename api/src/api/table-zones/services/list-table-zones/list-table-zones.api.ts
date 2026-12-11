import type { RequestActor } from '../../../authentication';
import type { TableZoneView } from '../../dto';

/** Las zonas del restaurante, por nombre, con su horario y sus mesas. */
export abstract class ListTableZonesApi {
  abstract execute(actor: RequestActor): Promise<TableZoneView[]>;
}
