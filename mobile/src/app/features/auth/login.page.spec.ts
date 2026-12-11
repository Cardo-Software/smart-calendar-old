import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { IonInput } from '@ionic/angular/standalone';

import { environment } from '../../../environments/environment';
import { PendingBookingService } from '../../core/booking/pending-booking.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { today } from '../../shared/utils/calendar-day';
import { LoginPage } from './login.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('LoginPage', () => {
  let component: LoginPage;
  let fixture: ComponentFixture<LoginPage>;
  let http: HttpTestingController;
  let router: Router;

  const session = {
    accessToken: 'access',
    refreshToken: 'refresh',
    expiresIn: 900,
    user: {
      id: 'c1',
      kind: 'CLIENT',
      role: 'CLIENT',
      name: 'Cliente Demo',
      email: 'cliente@ejemplo.com',
    },
    business: {
      id: 'b1',
      slug: SLUG,
      name: 'Estética Luz',
      type: 'SALON',
      timezone: 'America/Mexico_City',
    },
  };

  /** Rellena y envía el formulario, y responde como lo haría el backend. */
  function login(): void {
    component.switchMode('password');
    component.form.setValue({
      email: 'cliente@ejemplo.com',
      password: 'secreta',
    });
    component.submit();
    http
      .expectOne(
        `${environment.apiUrl}/public/${SLUG}/auth/login`,
      )
      .flush(session);
  }

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    TestBed.inject(BusinessContextService).enter(SLUG);

    fixture = TestBed.createComponent(LoginPage);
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

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('no envía con el formulario vacío', () => {
    component.submit();

    expect(component.isSubmitting()).toBe(false);
    expect(component.form.touched).toBe(true);
  });

  it('por defecto manda un código al correo dentro del negocio', () => {
    component.form.controls.email.setValue('cliente@ejemplo.com');
    component.submit();

    const request = http.expectOne(
      `${environment.apiUrl}/public/${SLUG}/auth/otp/request`,
    );
    expect(request.request.body).toEqual({ email: 'cliente@ejemplo.com' });
    request.flush(null, { status: 202, statusText: 'Accepted' });

    expect(component.codeSentTo()).toBe('cliente@ejemplo.com');
  });

  it('con contraseña y "siguiente" en el correo, el foco salta a la contraseña', () => {
    component.switchMode('password');
    fixture.detectChanges();
    const [email, password] = fixture.debugElement.queryAll(
      By.directive(IonInput),
    );
    const setFocus = vi
      .spyOn(password.componentInstance as IonInput, 'setFocus')
      .mockResolvedValue(undefined);

    email.nativeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );

    expect(setFocus).toHaveBeenCalled();
  });

  it('el código válido aterriza en el inicio del cliente', () => {
    component.onVerified();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs`, {
      replaceUrl: true,
    });
  });

  it('con contraseña entra y aterriza en el inicio del cliente', () => {
    login();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs`, {
      replaceUrl: true,
    });
  });

  it('con ?volver= regresa a la pantalla que pidió entrar', () => {
    fixture.componentRef.setInput('volver', `/n/${SLUG}/tabs/citas`);

    login();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs/citas`, {
      replaceUrl: true,
    });
  });

  it('con una cita a medias vuelve a la reserva, no al inicio', () => {
    TestBed.inject(PendingBookingService).save({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: today(),
      startTime: '10:00',
    });

    login();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs/reservar`, {
      replaceUrl: true,
    });
  });
});
