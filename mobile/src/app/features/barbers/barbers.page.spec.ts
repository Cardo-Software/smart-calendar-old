import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { BusinessContextService } from '../../core/services/business-context.service';
import { BarbersPage } from './barbers.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('BarbersPage', () => {
  let component: BarbersPage;
  let fixture: ComponentFixture<BarbersPage>;
  let http: HttpTestingController;

  const barber = {
    id: 'b1',
    name: 'Alan Cabrales',
    kind: 'STAFF' as const,
    description: 'fade',
    photo: null,
    capacity: null,
    serviceIds: ['s1'],
  };

  /** El escaparate: la lista de quién atiende viene dentro de él. */
  function shopWindow(resources = [barber]) {
    return {
      id: 'n1',
      slug: SLUG,
      name: 'Barbería Smart',
      type: 'BARBERSHOP',
      timezone: 'America/Mexico_City',
      address: null,
      phone: null,
      photo: null,
      headline: null,
      description: null,
      googleReviewUrl: null,
      resources,
      services: [],
    };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    TestBed.inject(BusinessContextService).enter(SLUG);

    fixture = TestBed.createComponent(BarbersPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  /** El hueco más próximo se pide aparte, por recurso. */
  function flushNextAvailable(slot: object | null): void {
    http
      .expectOne(
        (request) =>
          request.url ===
          `${environment.apiUrl}/public/${SLUG}/resources/b1/next-available`,
      )
      .flush(slot);
  }

  it('se crea y pide la lista de barberos', () => {
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush(shopWindow());
    flushNextAvailable(null);

    expect(component.barbers()).toEqual([barber]);
  });

  it('marca como consultado al barbero que no tiene huecos', () => {
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush(shopWindow());
    flushNextAvailable(null);

    expect(component.hasCheckedAvailability('b1')).toBe(true);
    expect(component.nextAvailableLabel('b1')).toBeNull();
  });

  it('escribe el próximo hueco de hoy como "Hoy"', () => {
    const now = new Date();
    const date = `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`;

    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush(shopWindow());
    flushNextAvailable({
      date,
      startTime: '10:00',
      serviceId: 's1',
      serviceName: 'Corte clásico',
    });

    expect(component.nextAvailableLabel('b1')).toBe('Hoy · 10:00');
  });
});
