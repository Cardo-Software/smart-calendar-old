import type { Observable } from 'rxjs';

import type { BusinessChangeTopic } from '../../../../providers/business-changes';

/**
 * Lo que cambia en un negocio mientras alguien lo mira, para que su pantalla
 * se refresque sola. 404 si el negocio no existe.
 */
export abstract class WatchPublicBusinessApi {
  abstract execute(slug: string): Promise<Observable<BusinessChangeTopic>>;
}
