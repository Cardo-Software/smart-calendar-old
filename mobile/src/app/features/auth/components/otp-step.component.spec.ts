import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { OTP_SUCCESS_PAUSE_MS, OtpStepComponent } from './otp-step.component';

const SESSION = {
  accessToken: 'a',
  refreshToken: 'r',
  expiresIn: 900,
  user: {
    id: 'acc-1',
    kind: 'ACCOUNT',
    role: 'OWNER',
    name: 'Ana',
    email: 'ana@example.com',
    hasPassword: false,
  },
  business: {
    id: 'biz-1',
    slug: 'estetica-luz',
    name: 'Estética Luz',
    type: 'SALON',
    timezone: 'America/Mexico_City',
  },
};

describe('OtpStepComponent', () => {
  let fixture: ComponentFixture<OtpStepComponent>;
  let component: OtpStepComponent;
  let http: HttpTestingController;

  function create(options: { justSent?: boolean; slug?: string } = {}): void {
    fixture = TestBed.createComponent(OtpStepComponent);
    fixture.componentRef.setInput('email', 'ana@example.com');
    fixture.componentRef.setInput('justSent', options.justSent ?? false);
    if (options.slug) {
      fixture.componentRef.setInput('slug', options.slug);
    }
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('dice a qué correo salió el código', () => {
    create();

    expect(fixture.nativeElement.textContent).toContain('ana@example.com');
  });

  /** Lo que hace Ionic al escribir o pegar en el campo. */
  function type(value: string): void {
    component.code.setValue(value);
    component.onCodeInput(new CustomEvent('ionInput', { detail: { value } }));
  }

  it('no entra solo al completar los seis dígitos: espera a Ingresar', () => {
    create();

    type('123456');

    http.expectNone(`${environment.apiUrl}/auth/otp/verify`);
    expect(component.canSubmit()).toBe(true);
  });

  it('al pegar el código con espacios o texto se queda con los dígitos', () => {
    create();

    type('Tu código: 123 456');

    expect(component.code.value).toBe('123456');
    expect(component.canSubmit()).toBe(true);
  });

  it('el código de una cuenta abre la sesión y avisa tras el "¡Listo!"', () => {
    vi.useFakeTimers();
    try {
      create();
      const verified = vi.fn();
      component.verified.subscribe(verified);

      type('123456');
      component.verify();
      expect(component.phase()).toBe('verifying');

      const request = http.expectOne(`${environment.apiUrl}/auth/otp/verify`);
      expect(request.request.body).toEqual({
        email: 'ana@example.com',
        code: '123456',
      });
      request.flush(SESSION);

      expect(component.phase()).toBe('done');
      expect(verified).not.toHaveBeenCalled();

      vi.advanceTimersByTime(OTP_SUCCESS_PAUSE_MS);
      expect(verified).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'acc-1' }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('el envío del formulario (botón o Enter) lo atrapa Angular: no recarga la página', () => {
    create();
    type('123456');

    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    const submit = new Event('submit', { cancelable: true });
    form.dispatchEvent(submit);

    expect(submit.defaultPrevented).toBe(true);
    http
      .expectOne(`${environment.apiUrl}/auth/otp/verify`)
      .flush(SESSION);
  });

  it('con slug, valida el código del cliente en su negocio', () => {
    create({ slug: 'estetica-luz' });

    component.code.setValue('123456');
    component.verify();

    http
      .expectOne(`${environment.apiUrl}/public/estetica-luz/auth/otp/verify`)
      .flush({ ...SESSION, user: { ...SESSION.user, kind: 'CLIENT' } });
  });

  it('no manda nada hasta tener los seis dígitos', () => {
    create();

    component.code.setValue('123');
    component.verify();

    http.expectNone(`${environment.apiUrl}/auth/otp/verify`);
  });

  it('un código erróneo enseña el error y vacía el campo', () => {
    create();

    component.code.setValue('123456');
    component.verify();
    http.expectOne(`${environment.apiUrl}/auth/otp/verify`).flush(
      {
        type: 'BUSINESS_RULE',
        action: 'SHOW_MESSAGE',
        code: 'OTP_INVALID',
        message: 'El código no es correcto.',
        parameters: {},
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    expect(component.errorMessage()).toBe('El código no es correcto.');
    expect(component.code.value).toBe('');
    expect(component.phase()).toBe('idle');
  });

  it('recién enviado, hace esperar antes de reenviar', () => {
    create({ justSent: true });

    expect(component.cooldown()).toBe(60);
    component.resend();
    http.expectNone(`${environment.apiUrl}/auth/otp/request`);
  });

  it('reenvía el código al mismo correo y vuelve a esperar', () => {
    create();

    component.resend();

    const request = http.expectOne(`${environment.apiUrl}/auth/otp/request`);
    expect(request.request.body).toEqual({ email: 'ana@example.com' });
    request.flush(null, { status: 202, statusText: 'Accepted' });

    expect(component.isResent()).toBe(true);
    expect(component.cooldown()).toBe(60);
  });
});
