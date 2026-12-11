import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { BusinessContextService } from '../../core/services/business-context.service';
import { PortfolioPage } from './portfolio.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('PortfolioPage', () => {
  let component: PortfolioPage;
  let fixture: ComponentFixture<PortfolioPage>;
  let http: HttpTestingController;

  /**
   * El portafolio cuelga de las pestañas: lo ve un cliente con sesión en este
   * negocio, y de su sesión sale cómo se llama quien atiende.
   */
  function signInAsClientOf(type: string): void {
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({ id: 'c1', kind: 'CLIENT', role: 'CLIENT', name: 'Ana' }),
    );
    localStorage.setItem(
      'sc.business',
      JSON.stringify({ id: 'n1', slug: SLUG, name: 'Negocio', type }),
    );
  }

  async function setup(type = 'BARBERSHOP'): Promise<void> {
    signInAsClientOf(type);

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    TestBed.inject(BusinessContextService).enter(SLUG);

    fixture = TestBed.createComponent(PortfolioPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('barberId', 'b1');
    fixture.detectChanges();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  /** El escaparate trae la lista entera; de ahí se saca el barbero de la ruta. */
  function flushShopWindow(
    description: string | null = null,
    type = 'BARBERSHOP',
  ): void {
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush({
        id: 'n1',
        slug: SLUG,
        name: 'Barbería Smart',
        type,
        timezone: 'America/Mexico_City',
        address: null,
        phone: null,
        photo: null,
        headline: null,
        description: null,
        googleReviewUrl: null,
        resources: [
          {
            id: 'b1',
            name: 'Alan Cabrales',
            kind: 'STAFF',
            description,
            photo: null,
            capacity: null,
            serviceIds: [],
          },
        ],
        services: [],
      });
  }

  function flushPortfolio(items: object[]): void {
    http
      .expectOne(
        `${environment.apiUrl}/public/${SLUG}/resources/b1/portfolio`,
      )
      .flush(items);
  }

  it('saca del escaparate al barbero de la ruta, con su portafolio', async () => {
    await setup();
    flushShopWindow();
    flushPortfolio([
      { id: 'p1', beforePhoto: 'antes.jpg', afterPhoto: 'despues.jpg' },
    ]);

    expect(component.barber()?.name).toBe('Alan Cabrales');
    expect(component.items()).toHaveLength(1);
  });

  it('llama "Barbero" al que no declara especialidad', async () => {
    await setup();
    flushShopWindow();
    flushPortfolio([]);

    expect(component.specialty()).toBe('Barbero');
  });

  it('en un spa, al que no declara especialidad lo llama "Terapeuta"', async () => {
    await setup('SPA');
    flushShopWindow(null, 'SPA');
    flushPortfolio([]);

    expect(component.specialty()).toBe('Terapeuta');
  });
});
