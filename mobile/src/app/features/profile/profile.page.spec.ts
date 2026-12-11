import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { ProfilePage } from './profile.page';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let http: HttpTestingController;

  const profile = {
    id: 'c1',
    name: 'Cliente de Pruebas',
    phone: '+526692763493',
    email: 'cliente@example.com',
    emailVerified: true,
    hasPassword: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  it('parte el teléfono guardado en lada y número', () => {
    http.expectOne(`${environment.apiUrl}/me`).flush(profile);

    expect(component.form.getRawValue()).toEqual({
      name: 'Cliente de Pruebas',
      dialCode: '+52',
      phone: '6692763493',
      email: 'cliente@example.com',
    });
  });

  it('vuelve a unir lada y número al guardar', () => {
    http.expectOne(`${environment.apiUrl}/me`).flush(profile);

    component.form.controls.name.setValue('Otro Nombre');
    component.save();

    const request = http.expectOne(`${environment.apiUrl}/me`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      name: 'Otro Nombre',
      phone: '+526692763493',
      email: 'cliente@example.com',
    });

    request.flush({ ...profile, name: 'Otro Nombre' });
    expect(component.toastMessage()).toBe('Perfil actualizado.');
  });

  it('no guarda con un teléfono incompleto', () => {
    http.expectOne(`${environment.apiUrl}/me`).flush(profile);

    component.form.controls.phone.setValue('669');
    component.save();

    expect(component.isSaving()).toBe(false);
  });

  it('no guarda con el correo vacío: con él entra', () => {
    http.expectOne(`${environment.apiUrl}/me`).flush(profile);

    component.form.controls.email.setValue('');
    component.save();

    expect(component.isSaving()).toBe(false);
  });

  it('confirma el correo nuevo con el código', () => {
    http
      .expectOne(`${environment.apiUrl}/me`)
      .flush({ ...profile, emailVerified: false });

    component.code.setValue('123456');
    component.verifyEmail();

    const request = http.expectOne(`${environment.apiUrl}/me/verify-email`);
    expect(request.request.body).toEqual({ code: '123456' });
    request.flush({ ...profile, emailVerified: true });

    expect(component.isEmailUnverified()).toBe(false);
    expect(component.toastMessage()).toBe('Correo confirmado.');
  });

  it('con el correo sin confirmar lo avisa y reenvía el código', () => {
    http
      .expectOne(`${environment.apiUrl}/me`)
      .flush({ ...profile, emailVerified: false });
    fixture.detectChanges();

    expect(component.isEmailUnverified()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Sin confirmar.');

    component.resendVerification();
    http
      .expectOne(`${environment.apiUrl}/me/resend-verification`)
      .flush(null, { status: 202, statusText: 'Accepted' });

    expect(component.isResent()).toBe(true);
  });

  it('con el correo confirmado no avisa nada', () => {
    http.expectOne(`${environment.apiUrl}/me`).flush(profile);

    expect(component.isEmailUnverified()).toBe(false);
  });

  it('cerrar sesión primero pregunta, y sólo sale al confirmar', () => {
    http.expectOne(`${environment.apiUrl}/me`).flush(profile);
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);

    component.logout();
    expect(component.isLogoutAlertOpen()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();

    component.signOut();
    expect(navigate).toHaveBeenCalled();
  });
});
