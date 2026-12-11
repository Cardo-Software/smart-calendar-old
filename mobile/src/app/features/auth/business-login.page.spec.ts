import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { errorInterceptor } from '../../core/interceptors/error.interceptor';
import { SessionService } from '../../core/services/session.service';
import { BusinessLoginPage } from './business-login.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('BusinessLoginPage', () => {
  let component: BusinessLoginPage;
  let fixture: ComponentFixture<BusinessLoginPage>;
  let http: HttpTestingController;
  let router: Router;

  const session = {
    accessToken: 'access',
    refreshToken: 'refresh',
    expiresIn: 900,
    user: {
      id: 'u1',
      kind: 'ACCOUNT',
      role: 'OWNER',
      name: 'Luz',
      email: 'demo-estetica@smartcalendar.app',
    },
    business: {
      id: 'b1',
      slug: SLUG,
      name: 'Estética Luz',
      type: 'SALON',
      timezone: 'America/Mexico_City',
    },
  };

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      providers: [
        // El mismo interceptor que en la app: es quien convierte el fallo
        // HTTP en el ApiError que la pantalla lee.
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BusinessLoginPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('no envía con el formulario vacío', () => {
    component.submit();

    expect(component.isSubmitting()).toBe(false);
    expect(component.form.touched).toBe(true);
  });

  it('por defecto manda un código al correo y pasa a pedirlo', () => {
    component.form.controls.email.setValue('demo-estetica@smartcalendar.app');
    component.submit();

    const request = http.expectOne(`${environment.apiUrl}/auth/otp/request`);
    expect(request.request.body).toEqual({
      email: 'demo-estetica@smartcalendar.app',
    });
    request.flush(null, { status: 202, statusText: 'Accepted' });
    fixture.detectChanges();

    expect(component.codeSentTo()).toBe('demo-estetica@smartcalendar.app');
    expect(fixture.nativeElement.textContent).toContain('Revisa tu correo');

    component.backToLogin();
    expect(component.codeSentTo()).toBeNull();
  });

  it('el código válido abre el panel', () => {
    component.onVerified();

    expect(router.navigateByUrl).toHaveBeenCalled();
  });

  it('con contraseña entra por la ruta de cuentas, no por la pública', () => {
    component.switchMode('password');
    component.form.setValue({
      email: 'demo-estetica@smartcalendar.app',
      password: 'Demo1234!',
    });
    component.submit();

    const request = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(request.request.body).toEqual({
      email: 'demo-estetica@smartcalendar.app',
      password: 'Demo1234!',
    });
    request.flush(session);

    const sessionService = TestBed.inject(SessionService);
    expect(sessionService.isBusiness()).toBe(true);
    expect(sessionService.isOwner()).toBe(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin', {
      replaceUrl: true,
    });
  });

  it('con contraseña, la pide antes de enviar', () => {
    component.switchMode('password');
    component.form.controls.email.setValue('demo-estetica@smartcalendar.app');
    component.submit();

    http.expectNone(`${environment.apiUrl}/auth/login`);
    expect(component.form.controls.password.invalid).toBe(true);
  });

  it('deja el error a la vista si las credenciales no valen', () => {
    component.switchMode('password');
    component.form.setValue({
      email: 'demo-estetica@smartcalendar.app',
      password: 'mala',
    });
    component.submit();

    http.expectOne(`${environment.apiUrl}/auth/login`).flush(
      {
        type: 'UNAUTHORIZED',
        action: 'NONE',
        code: 'INVALID_CREDENTIALS',
        message: 'Correo o contraseña incorrectos.',
        parameters: {},
      },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(component.errorMessage()).not.toBeNull();
    expect(component.isSubmitting()).toBe(false);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('una cuenta sin confirmar recibe un código en lugar del error', () => {
    component.switchMode('password');
    component.form.setValue({
      email: 'luz@example.com',
      password: 'Secreta#123',
    });
    component.submit();

    http.expectOne(`${environment.apiUrl}/auth/login`).flush(
      {
        type: 'AUTHORIZATION',
        action: 'NONE',
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Confirma tu correo para entrar.',
        parameters: { email: 'luz@example.com' },
      },
      { status: 403, statusText: 'Forbidden' },
    );
    http
      .expectOne(`${environment.apiUrl}/auth/otp/request`)
      .flush(null, { status: 202, statusText: 'Accepted' });

    expect(component.codeSentTo()).toBe('luz@example.com');
    expect(component.errorMessage()).toBeNull();
  });
});
