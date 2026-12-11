import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ReviewPromptService } from '../../core/booking/review-prompt.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { environment } from '../../../environments/environment';
import { TabsPage } from './tabs.page';

const SLUG = 'estetica-luz';

describe('TabsPage', () => {
  let http: HttpTestingController;
  let check: ReturnType<typeof vi.fn>;

  function create(googleReviewUrl: string | null): TabsPage {
    const fixture = TestBed.createComponent(TabsPage);
    fixture.detectChanges();

    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush({
      id: 'n1',
      slug: SLUG,
      name: 'Estética Luz',
      type: 'SALON',
      timezone: 'America/Mexico_City',
      address: null,
      phone: null,
      photo: null,
      headline: null,
      description: null,
      googleReviewUrl,
      resources: [],
      services: [],
    });

    return fixture.componentInstance;
  }

  beforeEach(async () => {
    localStorage.clear();
    check = vi.fn();

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ReviewPromptService,
          useValue: { check, booking: () => null, dismiss: vi.fn() },
        },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);

    // Las pestañas sólo se ven con la sesión de un cliente de este negocio.
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({
        id: 'c1',
        kind: 'CLIENT',
        role: 'CLIENT',
        name: 'Ana',
        email: null,
      }),
    );
    localStorage.setItem(
      'sc.business',
      JSON.stringify({
        id: 'n1',
        slug: SLUG,
        name: 'Estética Luz',
        type: 'SALON',
        timezone: 'America/Mexico_City',
      }),
    );
    TestBed.inject(BusinessContextService).enter(SLUG);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('se crea', () => {
    expect(create(null)).toBeTruthy();
  });

  it('con enlace de reseñas mira si hay una visita por la que preguntar', () => {
    create('https://g.page/r/estetica-luz/review');

    expect(check).toHaveBeenCalled();
  });

  it('sin enlace de reseñas no pregunta', () => {
    create(null);

    expect(check).not.toHaveBeenCalled();
  });
});
