import type { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { BusinessChangesService } from '../../../../providers/business-changes';
import { BUSINESS } from '../../../../testing/fixtures';
import { WatchPublicBusinessService } from './watch-public-business.service';

function build(found = true) {
  const businesses = {
    execute: jest.fn(async () => (found ? BUSINESS : null)),
  } as unknown as GetBusinessBySlugAdapterApi;
  const changes = new BusinessChangesService();

  return {
    service: new WatchPublicBusinessService(businesses, changes),
    changes,
  };
}

describe('WatchPublicBusinessService', () => {
  it('escucha los cambios del negocio del slug, y sólo esos', async () => {
    const { service, changes } = build();
    const seen: string[] = [];

    (await service.execute('estetica-luz')).subscribe((topic) =>
      seen.push(topic),
    );
    changes.publish('otro-negocio', 'services');
    changes.publish(BUSINESS.id, 'bookings');

    expect(seen).toEqual(['bookings']);
  });

  it('un slug que no existe responde 404', async () => {
    const { service } = build(false);

    await expect(service.execute('no-existe')).rejects.toMatchObject({
      code: 'BUSINESS_NOT_FOUND',
    });
  });
});
