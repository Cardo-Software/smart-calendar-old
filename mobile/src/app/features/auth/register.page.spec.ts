import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { PendingBookingService } from '../../core/booking/pending-booking.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { today } from '../../shared/utils/calendar-day';
import { RegisterPage } from './register.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('RegisterPage', () => {
  let component: RegisterPage;
  let fixture: ComponentFixture<RegisterPage>;
  let http: HttpTestingController;
  let router: Router;

  /** Rellena y envía el formulario, y responde como lo haría el backend. */
  function register(): void {
    component.form.setValue({
      name: 'Sonrix Balcazar',
      dialCode: '+52',
      phone: '6692763493',
      email: 'sonrix@example.com',
    });
    component.submit();
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}/auth/register`)
      .flush(
        { verificationRequired: true, email: 'sonrix@example.com' },
        { status: 201, statusText: 'Created' },
      );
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

    fixture = TestBed.createComponent(RegisterPage);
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

  it('pide el correo: con él entra', () => {
    component.form.controls.email.setValue('');

    expect(component.form.controls.email.valid).toBe(false);
  });

  it('rechaza un teléfono que no tenga diez dígitos', () => {
    component.form.controls.phone.setValue('66927');

    expect(component.form.controls.phone.valid).toBe(false);
  });

  it('avisa en rojo cuando el teléfono no lleva diez dígitos', () => {
    component.form.controls.phone.setValue('66927');
    component.form.controls.phone.markAsTouched();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const hint = host.querySelector('.register-phone .auth-form__hint--error');

    expect(hint?.textContent).toContain('10 dígitos');
  });

  it('manda el teléfono con su lada y el correo, sin contraseña', () => {
    component.form.setValue({
      name: 'Sonrix Balcazar',
      dialCode: '+52',
      phone: '6692763493',
      email: 'sonrix@example.com',
    });
    component.submit();

    const request = http.expectOne(
      `${environment.apiUrl}/public/${SLUG}/auth/register`,
    );
    expect(request.request.body).toEqual({
      name: 'Sonrix Balcazar',
      phone: '+526692763493',
      email: 'sonrix@example.com',
    });
    request.flush(
      { verificationRequired: true, email: 'sonrix@example.com' },
      { status: 201, statusText: 'Created' },
    );

    expect(component.codeSentTo()).toBe('sonrix@example.com');
  });

  it('tras registrarse pide el código, sin abrir sesión todavía', () => {
    register();
    fixture.detectChanges();

    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Revisa tu correo');
  });

  it('con el código válido aterriza en el inicio del cliente', () => {
    register();
    component.onVerified();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs`, {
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

    register();
    component.onVerified();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs/reservar`, {
      replaceUrl: true,
    });
  });
});
