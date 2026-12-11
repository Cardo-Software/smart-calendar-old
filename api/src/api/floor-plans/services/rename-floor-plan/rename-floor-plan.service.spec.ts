import type { DataSource, EntityManager } from 'typeorm';

import {
  BusinessEntity,
  TableZoneEntity,
} from '../../../../domain/smart_calendar/entities';
import { OWNER } from '../../../../testing/fixtures';
import { RenameFloorPlanService } from './rename-floor-plan.service';

const TERRAZA = '99999999-9999-4999-8999-999999999999';

/** Un restaurante con una zona; lo justo para renombrar planos. */
function build() {
  const business: Partial<BusinessEntity> = {
    id: 'biz-1',
    plan_name: null,
    plan_cols: null,
    plan_rows: null,
  };
  const zones: Partial<TableZoneEntity>[] = [
    { id: TERRAZA, business_id: 'biz-1', name: 'Terraza' },
    { id: 'z-2', business_id: 'biz-1', name: 'Patio' },
  ];
  const self = {} as { manager: EntityManager };
  const manager = {
    find: jest.fn(async (entity: unknown) =>
      entity === TableZoneEntity ? zones : [],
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
    existsBy: jest.fn(async (_entity: unknown, where: { name: string }) =>
      zones.some(
        (zone) => zone.name?.toLowerCase() === where.name.toLowerCase(),
      ),
    ),
    update: jest.fn(
      async (_entity: unknown, _where: object, values: object) => {
        Object.assign(business, values);
      },
    ),
    save: jest.fn(async (row: object) => row),
    transaction: jest.fn(async (work: (m: EntityManager) => Promise<unknown>) =>
      work(self.manager),
    ),
  };
  self.manager = manager as unknown as EntityManager;
  const dataSource = {
    manager,
    transaction: manager.transaction,
  } as unknown as DataSource;

  return { business, zones, rename: new RenameFloorPlanService(dataSource) };
}

describe('Renombrar un plano', () => {
  it('el principal guarda su nombre; vacío vuelve al de por defecto', async () => {
    const { rename, business } = build();

    const view = await rename.execute(OWNER, 'main', 'Comedor');
    expect(business.plan_name).toBe('Comedor');
    expect(view).toMatchObject({ id: 'main', name: 'Comedor' });

    await rename.execute(OWNER, 'main', null);
    expect(business.plan_name).toBeNull();
  });

  it('una zona cambia su nombre, sin repetir el de otra', async () => {
    const { rename, zones } = build();

    await rename.execute(OWNER, TERRAZA, 'Jardín');
    expect(zones[0].name).toBe('Jardín');

    await expect(rename.execute(OWNER, TERRAZA, 'patio')).rejects.toMatchObject(
      { code: 'TABLE_ZONE_NAME_TAKEN' },
    );
    await expect(rename.execute(OWNER, TERRAZA, null)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });

  it('un plano que no es main ni una zona del negocio responde 404', async () => {
    const { rename } = build();

    await expect(
      rename.execute(OWNER, 'otra-cosa', 'Lo que sea'),
    ).rejects.toMatchObject({ code: 'TABLE_ZONE_NOT_FOUND' });
  });
});
