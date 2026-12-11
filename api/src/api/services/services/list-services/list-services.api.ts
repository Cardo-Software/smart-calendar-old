import type { RequestActor } from '../../../authentication';
import type { ServiceView } from '../../dto';

/** Catálogo activo del negocio, con los recursos que ofrecen cada servicio. */
export abstract class ListServicesApi {
  abstract execute(actor: RequestActor): Promise<ServiceView[]>;
}
