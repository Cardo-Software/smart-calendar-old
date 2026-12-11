import type { RequestActor } from '../../../authentication';

/** Baja lógica: el recurso desaparece del catálogo pero conserva su historial. */
export abstract class ArchiveResourceApi {
  abstract execute(actor: RequestActor, resourceId: string): Promise<void>;
}
