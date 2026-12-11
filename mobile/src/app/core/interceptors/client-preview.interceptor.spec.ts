import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { MyProfile } from '../../api/profile.types';
import { environment } from '../../../environments/environment';
import { BusinessContextService } from '../services/business-context.service';
import { ClientPreviewService } from '../services/client-preview.service';
import { clientPreviewInterceptor } from './client-preview.interceptor';

const SLUG = 'estetica-luz';
const ME_URL = `${environment.apiUrl}/me`;

describe('clientPreviewInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  const shopWindow = {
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
    googleReviewUrl: null,
    resources: [],
    services: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([clientPreviewInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('fuera de la vista de cliente deja pasar lo del cliente', () => {
    http.get(ME_URL).subscribe();

    backend.expectOne(ME_URL).flush({});
  });

  it('en la vista lo contesta el cliente de ejemplo y no llega al backend', () => {
    TestBed.inject(BusinessContextService).enterPreview(SLUG);
    let profile: MyProfile | undefined;

    http.get<MyProfile>(ME_URL).subscribe((value) => (profile = value));
    // Lo único que sale es el escaparate, para armar la vista.
    backend.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(shopWindow);

    backend.expectNone(ME_URL);
    expect(profile?.name).toBe('Cliente de ejemplo');
  });

  it('lo que cambia algo lo cuenta debajo de la barra', () => {
    TestBed.inject(BusinessContextService).enterPreview(SLUG);

    http.patch(ME_URL, { name: 'Marta Ruiz' }).subscribe();
    backend.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(shopWindow);

    expect(TestBed.inject(ClientPreviewService).notice()).toBe(
      'Es un cambio de ejemplo: no se guarda.',
    );
  });
});
