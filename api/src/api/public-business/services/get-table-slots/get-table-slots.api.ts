import type { TableSlotsQueryDto, TableSlotsView } from '../../dto';

/**
 * Horas del día en las que hay al menos una mesa libre donde cabe el grupo.
 * Es el paso de fecha y hora cuando el restaurante tiene plano: la mesa se
 * elige después, sobre el plano.
 */
export abstract class GetTableSlotsApi {
  abstract execute(
    slug: string,
    query: TableSlotsQueryDto,
  ): Promise<TableSlotsView>;
}
