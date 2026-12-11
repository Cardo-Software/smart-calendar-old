import type { NextAvailableSlotView } from '../../dto';

export interface GetNextAvailableQuery {
  businessId: string;
  resourceId: string;
  /** Si falta, se usa el primer servicio que ofrece el recurso. */
  serviceId?: string;
}

/** Primer hueco del recurso en los próximos días, para la tarjeta pública. */
export abstract class GetNextAvailableSlotApi {
  abstract execute(
    query: GetNextAvailableQuery,
  ): Promise<NextAvailableSlotView | null>;
}
