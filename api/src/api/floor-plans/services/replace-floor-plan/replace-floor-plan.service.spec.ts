import type { DataSource, EntityManager } from 'typeorm';

import {
  BusinessEntity,
  FloorElementEntity,
  ResourceEntity,
  TableZoneEntity,
} from '../../../../domain/smart_calendar/entities';
import { OWNER } from '../../../../testing/fixtures';
import type { ReplaceFloorPlanDto } from '../../dto';
import { ListFloorPlansService } from '../list-floor-plans/list-floor-plans.service';
import { ReplaceFloorPlanService } from './replace-floor-plan.service';

const SALON_1 = '11111111-1111-4111-8111-111111111111';
const SALON_2 = '22222222-2222-4222-8222-222222222222';
const TERRAZA_1 = '33333333-3333-4333-8333-333333333333';
const TERRAZA = '99999999-9999-4999-8999-999999999999';

/** Un `zone_id` del where: un id, o `IsNull()` (un FindOperator). */
function sameZone(row: { zone_id: string | null }, wanted: unknown): boolean {
  if (wanted === undefined) return true;
  return typeof wanted === 'string'
    ? row.zone_id === wanted
    : row.zone_id === null;
}

/**
 * Restaurante con dos mesas sin zona (una ya colocada), una en la terraza y
 * un elemento en el lienzo del negocio. Un EntityManager en memoria con lo
 * justo para el plano.
 */
function build() {
  const business: Partial<BusinessEntity> = {
    id: 'biz-1',
    plan_cols: null,
    plan_rows: null,
  };
  const zones: Partial<TableZoneEntity>[] = [
    {
      id: TERRAZA,
      business_id: 'biz-1',
      name: 'Terraza',
      plan_cols: null,
      plan_rows: null,
    },
  ];
  const unplaced = {
    plan_x: null,
    plan_y: null,
    plan_w: null,
    plan_h: null,
    plan_rotation: null,
    plan_shape: null,
  };
  const tables: Partial<ResourceEntity>[] = [
    {
      id: SALON_1,
      name: 'Mesa 1',
      capacity: 4,
      zone_id: null,
      plan_x: 1,
      plan_y: 1,
      plan_w: 2,
      plan_h: 2,
      plan_rotation: 0,
      plan_shape: 'SQUARE',
    },
    { id: SALON_2, name: 'Mesa 2', capacity: 2, zone_id: null, ...unplaced },
    {
      id: TERRAZA_1,
      name: 'Mesa T1',
      capacity: 6,
      zone_id: TERRAZA,
      ...unplaced,
    },
  ];
  let elements: Partial<FloorElementEntity>[] = [
    {
      id: 'el-old',
      business_id: 'biz-1',
      zone_id: null,
      kind: 'DOOR',
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      rotation: 0,
    },
  ];
  let nextId = 1;
  const self = {} as { manager: EntityManager };

  const manager = {
    find: jest.fn(
      async (entity: unknown, options?: { where?: { zone_id?: unknown } }) => {
        const where = options?.where ?? {};
        if (entity === ResourceEntity) {
          return tables.filter((table) =>
            sameZone(table as { zone_id: string | null }, where.zone_id),
          );
        }
        if (entity === TableZoneEntity) return zones;
        if (entity === FloorElementEntity) return elements;
        return [];
      },
    ),
    findOne: jest.fn(
      async (entity: unknown, options: { where: { id: string } }) => {
        if (entity === BusinessEntity) return business;
        if (entity === TableZoneEntity) {
          return zones.find((zone) => zone.id === options.where.id) ?? null;
        }
        return null;
      },
    ),
    update: jest.fn(
      async (entity: unknown, where: { id: string }, values: object) => {
        if (entity === BusinessEntity) Object.assign(business, values);
        if (entity === TableZoneEntity) {
          Object.assign(
            zones.find((zone) => zone.id === where.id)!,
            values,
          );
        }
        if (entity === ResourceEntity) {
          Object.assign(
            tables.find((table) => table.id === where.id)!,
            values,
          );
        }
      },
    ),
    delete: jest.fn(async (entity: unknown, where: { zone_id?: unknown }) => {
      if (entity === FloorElementEntity) {
        elements = elements.filter(
          (element) =>
            !sameZone(element as { zone_id: string | null }, where.zone_id),
        );
      }
    }),
    create: jest.fn((_entity: unknown, data: object) => ({ ...data })),
    save: jest.fn(
      async (_entity: unknown, rows: Partial<FloorElementEntity>[]) => {
        for (const row of rows) {
          row.id = `el-${nextId++}`;
          elements.push(row);
        }
        return rows;
      },
    ),
    transaction: jest.fn(async (work: (m: EntityManager) => Promise<unknown>) =>
      work(self.manager),
    ),
  };
  self.manager = manager as unknown as EntityManager;
  const dataSource = {
    manager,
    transaction: manager.transaction,
  } as unknown as DataSource;

  return {
    business,
    zones,
    tables,
    elements: () => elements,
    replace: new ReplaceFloorPlanService(dataSource),
    list: new ListFloorPlansService(dataSource),
  };
}

function salonPlan(
  overrides: Partial<ReplaceFloorPlanDto> = {},
): ReplaceFloorPlanDto {
  return {
    cols: 16,
    rows: 10,
    tables: [
      { id: SALON_2, x: 5, y: 3, w: 1, h: 1, rotation: 0, shape: 'ROUND' },
    ],
    elements: [
      { kind: 'BAR', label: 'Barra', x: 0, y: 9, w: 16, h: 1, rotation: 0 },
    ],
    ...overrides,
  };
}

describe('Plano del restaurante', () => {
  it('sin nada guardado, cada lienzo sale con el tamaño por defecto y sus mesas', async () => {
    const { list } = build();

    const plans = await list.execute(OWNER);

    expect(
      plans.map((plan) => [plan.id, plan.name, plan.cols, plan.rows]),
    ).toEqual([
      ['main', null, 20, 14],
      [TERRAZA, 'Terraza', 20, 14],
    ]);
    expect(
      plans[0].tables.map((table) => [table.name, table.placement?.x ?? null]),
    ).toEqual([
      ['Mesa 1', 1],
      ['Mesa 2', null],
    ]);
    expect(plans[1].tables.map((table) => table.name)).toEqual(['Mesa T1']);
  });

  it('guarda el lienzo del negocio: tamaño, mesas que vienen y las que no salen del plano', async () => {
    const { replace, business, tables, elements } = build();

    const view = await replace.execute(OWNER, 'main', salonPlan());

    expect(business).toMatchObject({ plan_cols: 16, plan_rows: 10 });
    // Mesa 1 estaba colocada y no vino: queda sin colocar.
    expect(tables[0]).toMatchObject({ plan_x: null, plan_shape: null });
    expect(tables[1]).toMatchObject({
      plan_x: 5,
      plan_y: 3,
      plan_w: 1,
      plan_shape: 'ROUND',
    });
    // La terraza no se toca.
    expect(tables[2].plan_x).toBeNull();
    expect(
      elements().map((element) => [element.kind, element.zone_id]),
    ).toEqual([['BAR', null]]);
    expect(view).toMatchObject({ id: 'main', cols: 16, rows: 10 });
    expect(view.elements).toHaveLength(1);
  });

  it('guarda el de una zona sin tocar los elementos del negocio', async () => {
    const { replace, zones, elements } = build();

    await replace.execute(
      OWNER,
      TERRAZA,
      salonPlan({
        tables: [
          {
            id: TERRAZA_1,
            x: 0,
            y: 0,
            w: 3,
            h: 2,
            rotation: 90,
            shape: 'RECT',
          },
        ],
        elements: [
          { kind: 'PLANT', label: null, x: 4, y: 0, w: 1, h: 1, rotation: 0 },
        ],
      }),
    );

    expect(zones[0]).toMatchObject({ plan_cols: 16, plan_rows: 10 });
    expect(
      elements().map((element) => [element.kind, element.zone_id]),
    ).toEqual([
      ['DOOR', null],
      ['PLANT', TERRAZA],
    ]);
  });

  it('una mesa de otra zona no se puede poner en este lienzo', async () => {
    const { replace } = build();

    await expect(
      replace.execute(
        OWNER,
        'main',
        salonPlan({
          tables: [
            {
              id: TERRAZA_1,
              x: 0,
              y: 0,
              w: 1,
              h: 1,
              rotation: 0,
              shape: 'ROUND',
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: 'FLOOR_PLAN_TABLE_NOT_IN_PLAN' });
  });

  it('un lienzo que no es main ni una zona del negocio responde 404', async () => {
    const { replace } = build();

    await expect(
      replace.execute(
        OWNER,
        '44444444-4444-4444-8444-444444444444',
        salonPlan(),
      ),
    ).rejects.toMatchObject({ code: 'TABLE_ZONE_NOT_FOUND' });
  });

  it('las mesas encimadas se rechazan antes de escribir nada', async () => {
    const { replace, business } = build();

    await expect(
      replace.execute(
        OWNER,
        'main',
        salonPlan({
          tables: [
            {
              id: SALON_1,
              x: 0,
              y: 0,
              w: 2,
              h: 2,
              rotation: 0,
              shape: 'SQUARE',
            },
            {
              id: SALON_2,
              x: 1,
              y: 1,
              w: 1,
              h: 1,
              rotation: 0,
              shape: 'ROUND',
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: 'FLOOR_PLAN_TABLES_OVERLAP' });
    expect(business.plan_cols).toBeNull();
  });
});
