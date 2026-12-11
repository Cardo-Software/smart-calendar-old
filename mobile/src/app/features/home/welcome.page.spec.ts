import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { BusinessContextService } from '../../core/services/business-context.service';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { WelcomePage } from './welcome.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('WelcomePage', () => {
  let component: WelcomePage;
  let fixture: ComponentFixture<WelcomePage>;
  let http: HttpTestingController;
  let router: Router;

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

    fixture = TestBed.createComponent(WelcomePage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  it('enseña la foto y la ficha del local sin pedir sesión', () => {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(business);

    expect(component.photo()).toBe('https://cdn.example/local.jpg');
    expect(component.headline()).toBe('Tu corte, a tu hora.');
    expect(component.description()).toBe('Agenda en segundos.');
    expect(component.reviewUrl()).toBe('https://g.page/r/review');
  });

  it('deja el hueco de la foto cuando el negocio no ha subido ninguna', () => {
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush({ ...business, photo: null });

    expect(component.photo()).toBeNull();
  });

  it('manda al asistente de reserva, no a pedir cuenta', () => {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(business);

    component.goToBooking();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/reservar`);
  });

  it('manda a entrar desde el enlace del pie', () => {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(business);

    component.goToLogin();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/login`);
  });

  it('en la vista de cliente agenda sin salir del panel', () => {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(business);
    TestBed.inject(BusinessContextService).enterPreview(SLUG);

    component.goToBooking();

    expect(router.navigateByUrl).toHaveBeenCalledWith(
      '/admin/vista-cliente/reservar',
    );
  });

  it('en la vista de cliente, entrar lo hace como el cliente de ejemplo', () => {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(business);
    TestBed.inject(BusinessContextService).enterPreview(SLUG);

    component.goToLogin();

    const preview = TestBed.inject(ClientPreviewService);

    expect(preview.isSignedIn()).toBe(true);
    expect(preview.user()?.name).toBe('Cliente de ejemplo');
    expect(router.navigateByUrl).toHaveBeenCalledWith(
      '/admin/vista-cliente/tabs',
    );
  });

  it('sigue enseñando la pantalla si la ficha no carga', () => {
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
