import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { BusinessContextService } from '../../core/services/business-context.service';
import { HomePage } from './home.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;
  let http: HttpTestingController;

  const business = {
    id: 'n1',
    slug: SLUG,
    name: 'Barbería Smart',
    type: 'BARBERSHOP',
    timezone: 'America/Mexico_City',
    address: 'Calle 1',
    phone: null,
    photo: 'https://cdn.example/local.jpg',
    headline: 'Tu corte, a tu hora.',
    description: 'Agenda en segundos.',
    googleReviewUrl: 'https://g.page/r/review',
    resources: [],
    services: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    TestBed.inject(BusinessContextService).enter(SLUG);

    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  it('muestra el titular y la descripción del negocio', () => {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(business);

    expect(component.headline()).toBe('Tu corte, a tu hora.');
    expect(component.description()).toBe('Agenda en segundos.');
    expect(component.reviewUrl()).toBe('https://g.page/r/review');
  });

  it('usa el nombre del negocio cuando no hay titular', () => {
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush({ ...business, headline: null });

    expect(component.headline()).toBe('Barbería Smart');
  });

  it('deja un mensaje si el perfil no carga', () => {
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush(
        { type: 'INTERNAL', code: 'BOOM', message: 'Falló', parameters: {} },
        { status: 500, statusText: 'Server Error' },
      );

    expect(component.isLoading()).toBe(false);
    expect(component.errorMessage()).not.toBeNull();
  });
});
