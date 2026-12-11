import type { RequestActor } from '../../../authentication';

/** Baja lógica: un servicio con reservas históricas nunca se borra. */
export abstract class ArchiveServiceApi {
  abstract execute(actor: RequestActor, serviceId: string): Promise<void>;
}
