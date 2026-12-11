import { BusinessChangesService } from './business-changes.service';

describe('BusinessChangesService', () => {
  it('a cada negocio le llegan sólo sus cambios', () => {
    const service = new BusinessChangesService();
    const seen: string[] = [];

    service.of('biz-1').subscribe((topic) => seen.push(topic));
    service.publish('biz-2', 'services');
    service.publish('biz-1', 'resources');

    expect(seen).toEqual(['resources']);
  });

  it('al apagarse cierra las suscripciones abiertas', () => {
    const service = new BusinessChangesService();
    let completed = false;

    service.of('biz-1').subscribe({ complete: () => (completed = true) });
    service.onModuleDestroy();

    expect(completed).toBe(true);
  });
});
