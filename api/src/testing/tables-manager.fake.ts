import type { EntityManager } from 'typeorm';

import {
  BusinessEntity,
  ResourceEntity,
  ResourceScheduleEntity,
  TableZoneEntity,
} from '../domain/smart_calendar/entities';

/** Lo que hay en la base de un restaurante, para los specs de mesas y zonas. */
export interface TablesState {
  business: Partial<BusinessEntity>;
  zones: Partial<TableZoneEntity>[];
  tables: Partial<ResourceEntity>[];
}

/**
 * Un EntityManager en memoria con lo justo para mesas, zonas y el horario del
 * restaurante. Ignora los filtros de `find`: cada spec monta sólo las filas
 * que cuentan. Sólo para tests.
 */
export function fakeTablesManager(state: TablesState) {
  let nextId = 1;
  // El propio manager, para pasárselo a quien abre una transacción.
  const self = {} as { manager: EntityManager };

  const manager = {
    find: jest.fn(async (entity: unknown) => {
      if (entity === ResourceEntity) return state.tables;
      if (entity === TableZoneEntity) return state.zones;
      return [];
    }),
    findOne: jest.fn(
      async (entity: unknown, options: { where: { id: string } }) => {
        if (entity === BusinessEntity) return state.business;
        if (entity === TableZoneEntity) {
          return (
            state.zones.find((zone) => zone.id === options.where.id) ?? null
          );
        }
        if (entity === ResourceEntity) {
          return (
            state.tables.find((table) => table.id === options.where.id) ?? null
          );
        }
        return null;
      },
    ),
    existsBy: jest.fn(
      async (_entity: unknown, where: { name: string; id?: unknown }) =>
        state.zones.some(
          (zone) => zone.name?.toLowerCase() === where.name.toLowerCase(),
        ),
    ),
    create: jest.fn((_entity: unknown, data: object) => ({ ...data })),
    save: jest.fn(async (...args: unknown[]) => {
      const row = (args.length > 1 ? args[1] : args[0]) as Partial<
        ResourceEntity & TableZoneEntity
      >;

      if (!row.id) {
        row.id = `new-${nextId++}`;

        if (row.kind) state.tables.push(row);
        else state.zones.push(row);
      }

      return row;
    }),
    update: jest.fn(
      async (entity: unknown, where: { zone_id?: string }, values: object) => {
        if (entity === BusinessEntity) Object.assign(state.business, values);
        if (entity === ResourceEntity) {
          state.tables
            .filter((table) => table.zone_id === where.zone_id)
            .forEach((table) => Object.assign(table, values));
        }
      },
    ),
    delete: jest.fn(async (entity: unknown, where: { id?: string }) => {
      if (entity === TableZoneEntity) {
        state.zones = state.zones.filter((zone) => zone.id !== where.id);
      }
    }),
    insert: jest.fn(async () => undefined),
    transaction: jest.fn(async (work: (m: EntityManager) => Promise<unknown>) =>
      work(self.manager),
    ),
  };

  self.manager = manager as unknown as EntityManager;

  return manager;
}

/** Las filas de horario que se escribieron en la última reescritura. */
export function insertedSchedule(
  manager: ReturnType<typeof fakeTablesManager>,
): Partial<ResourceScheduleEntity>[] {
  const calls = manager.insert.mock.calls as unknown as [
    unknown,
    Partial<ResourceScheduleEntity>[],
  ][];
  const last = calls
    .filter(([entity]) => entity === ResourceScheduleEntity)
    .at(-1);

  return last ? last[1] : [];
}
