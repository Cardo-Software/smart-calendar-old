import type { RequestActor } from '../../../authentication';

/**
 * Borra la zona. Sus mesas se quedan, sin zona, y vuelven al horario del
 * restaurante.
 */
export abstract class DeleteTableZoneApi {
  abstract execute(actor: RequestActor, zoneId: string): Promise<void>;
}
