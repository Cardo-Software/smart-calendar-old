import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import type { AuthSession } from '../../core/domain/auth/auth.models';
import type { Resource } from '../../core/domain/resources/resources.models';
import type { Service } from '../../core/domain/services/services.models';
import { AuthStore } from '../auth/auth.store';
import { ResourcesService } from '../resources/resources.service';
import { ServicesService } from '../services/services.service';
import { CatalogStore } from './catalog.store';

const session = (businessId: string, slug: string): AuthSession => ({
  accessToken: `access-${businessId}`,
  refreshToken: `refresh-${businessId}`,
  expiresIn: 900,
  user: {
    id: `owner-${businessId}`,
    kind: 'ACCOUNT',
    role: 'OWNER',
    name: 'Dueño',
    email: `${slug}@x.mx`,
  },
  business: {
    id: businessId,
    slug,
    name: slug,
    type: 'BARBERSHOP',
    timezone: 'America/Mexico_City',
  },
});

const resource = (id: string, name: string): Resource =>
  ({ id, name, kind: 'STAFF', description: null, photo: null, capacity: null }) as Resource;

const service = (id: string, name: string): Service =>
  ({ id, name, durationMinutes: 30, price: null }) as Service;

describe('CatalogStore', () => {
  let store: CatalogStore;
  let auth: AuthStore;
  let resourcesList: ReturnType<typeof vi.fn>;
  let servicesList: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    resourcesList = vi.fn();
    servicesList = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: ResourcesService, useValue: { list: resourcesList } },
        { provide: ServicesService, useValue: { list: servicesList } },
      ],
    });

    auth = TestBed.inject(AuthStore);
    store = TestBed.inject(CatalogStore);
  });

  it('loads once and serves the cache for the same business', () => {
    auth.setSession(session('biz-a', 'barberia'));
    resourcesList.mockReturnValue(of([resource('r1', 'Barbero Juan')]));
    servicesList.mockReturnValue(of([service('s1', 'Corte')]));

    store.ensureLoaded();
    store.ensureLoaded();

    expect(resourcesList).toHaveBeenCalledTimes(1);
    expect(store.resources()?.map((r) => r.name)).toEqual(['Barbero Juan']);
  });

  it('drops the cache when another business signs in on the same tab', () => {
    auth.setSession(session('biz-a', 'barberia'));
    resourcesList.mockReturnValue(of([resource('r1', 'Barbero Juan')]));
    servicesList.mockReturnValue(of([service('s1', 'Corte')]));
    store.ensureLoaded();

    // Cierra sesión y entra el restaurante.
    auth.clear();
    TestBed.tick();
    expect(store.loaded()).toBe(false);
    expect(store.resources()).toBeNull();

    auth.setSession({
      ...session('biz-b', 'trattoria'),
      business: { ...session('biz-b', 'trattoria').business, type: 'RESTAURANT' },
    });
    TestBed.tick();
    resourcesList.mockReturnValue(of([resource('t1', 'Mesa 1')]));
    servicesList.mockReturnValue(of([service('s2', 'Reserva de mesa')]));
    store.ensureLoaded();

    expect(resourcesList).toHaveBeenCalledTimes(2);
    expect(store.resources()?.map((r) => r.name)).toEqual(['Mesa 1']);
  });
});
