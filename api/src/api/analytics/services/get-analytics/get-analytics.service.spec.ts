import type { Repository } from 'typeorm';

import type { ClockService } from '../../../../providers/clock';
import { BUSINESS, OWNER, RESTAURANT } from '../../../../testing/fixtures';
import { GetAnalyticsService } from './get-analytics.service';

function build(business = BUSINESS) {
  // Repositorios vacíos: aquí sólo cuenta el rango y el tipo de negocio.
  const repo = <T extends object>() =>
    ({ find: jest.fn(async () => []) }) as unknown as Repository<T>;
  const service = new GetAnalyticsService(
    repo(),
    repo(),
    repo(),
    repo(),
    repo(),
    {
      execute: jest.fn(async () => business),
    },
    { currentDayIn: () => '2026-09-30' } as unknown as ClockService,
  );

  return { service };
}

describe('GetAnalyticsService', () => {
  it('sin rango analiza los últimos 30 días hasta hoy', async () => {
    const { service } = build();

    const view = await service.execute(OWNER, {});

    expect(view.current).toMatchObject({
      from: '2026-09-01',
      to: '2026-09-30',
    });
    expect(view.previous).toMatchObject({
      from: '2026-08-02',
      to: '2026-08-31',
    });
  });

  it('rechaza un rango al revés', async () => {
    const { service } = build();

    await expect(
      service.execute(OWNER, { from: '2026-09-10', to: '2026-09-01' }),
    ).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
  });

  it('rechaza más de un año', async () => {
    const { service } = build();

    await expect(
      service.execute(OWNER, { from: '2025-01-01', to: '2026-01-02' }),
    ).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
  });

  it('un restaurante no recibe cifras de dinero', async () => {
    const { service } = build(RESTAURANT);

    const view = await service.execute(OWNER, {});

    expect(view.current.revenue).toBeNull();
  });
});
