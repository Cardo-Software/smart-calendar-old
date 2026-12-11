import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { ActorRole } from '../../api/auth.types';
import type { BusinessProfile } from '../../api/business.types';
import { environment } from '../../../environments/environment';
import { AdminBusinessPage } from './admin-business.page';

describe('AdminBusinessPage', () => {
  let component: AdminBusinessPage;
  let fixture: ComponentFixture<AdminBusinessPage>;
  let http: HttpTestingController;

  const profile: BusinessProfile = {
    id: 'n1',
    slug: 'estetica-luz',
    name: 'Estética Luz',
    type: 'BARBERSHOP',
    timezone: 'America/Mazatlan',
    address: 'Calle 1',
    phone: null,
    contactEmail: null,
    photo: null,
    headline: 'Tu corte, a tu hora.',
    description: null,
    googleReviewUrl: null,
    remindersEnabled: true,
    reminderHoursBefore: 24,
  };

  const url = `${environment.apiUrl}/business`;

  async function create(role: ActorRole): Promise<void> {
    localStorage.clear();
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({ id: 'u1', kind: 'ACCOUNT', role, name: 'Luz', email: 'luz@ejemplo.com' }),
    );

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminBusinessPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(url).flush(profile);
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  describe('el dueño', () => {
    beforeEach(() => create('OWNER'));

    it('rellena el formulario con la ficha guardada', () => {
      expect(component.form.getRawValue()).toEqual({
        name: 'Estética Luz',
        address: 'Calle 1',
        phone: '',
        contactEmail: '',
        googleReviewUrl: '',
        headline: 'Tu corte, a tu hora.',
        description: '',
        remindersEnabled: true,
        reminderHoursBefore: 24,
      });
    });

    it('manda como nulo lo que se deja vacío', () => {
      component.save();

      const request = http.expectOne(url);
      expect(request.request.method).toBe('PATCH');
      expect(request.request.body).toEqual({
        name: 'Estética Luz',
        address: 'Calle 1',
        phone: null,
        contactEmail: null,
        googleReviewUrl: null,
        headline: 'Tu corte, a tu hora.',
        description: null,
        remindersEnabled: true,
        reminderHoursBefore: 24,
      });

      request.flush(profile);
      expect(component.toastMessage()).toBe('Ficha guardada.');
    });

    it('no guarda un enlace de reseñas que no sea https', () => {
      component.form.patchValue({ googleReviewUrl: 'g.page/resenas' });
      component.save();

      http.expectNone(url);
    });
  });

  it('el personal la ve pero no la guarda', async () => {
    await create('STAFF');

    expect(component.form.disabled).toBe(true);

    component.save();
    http.expectNone(url);
  });
});
