import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Platform } from '@ionic/angular/standalone';

import { environment } from '../../../environments/environment';
import { errorInterceptor } from '../../core/interceptors/error.interceptor';
import { SessionService } from '../../core/services/session.service';
import { BUSINESS_VERTICALS } from '../../shared/utils/business-verticals';
import { SignupBusinessPage } from './signup-business.page';

describe('SignupBusinessPage', () => {
  let component: SignupBusinessPage;
  let fixture: ComponentFixture<SignupBusinessPage>;
  let http: HttpTestingController;
  let router: Router;

  const salon = BUSINESS_VERTICALS.find((vertical) => vertical.type === 'SALON')!;

  /** Recorre los dos primeros pasos con datos válidos. */
  function fillBusiness(): void {
    component.pickType(salon);
    component.continueFromType();
    component.businessForm.patchValue({
      businessName: 'Estética Luz',
      timezone: 'America/Mazatlan',
    });
    component.continueToAccount();
  }

  function fillAccount(): void {
    component.accountForm.setValue({
      ownerName: 'Luz Pérez',
      email: 'luz@example.com',
    });
  }

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SignupBusinessPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('empieza preguntando el giro', () => {
    expect(component.step()).toBe(1);
  });

  it('elegir el giro sólo lo marca: Continuar pasa a los datos del negocio', () => {
    component.pickType(salon);

    expect(component.businessType()).toBe('SALON');
    expect(component.step()).toBe(1);

    component.continueFromType();
    expect(component.step()).toBe(2);
  });

  it('sin giro no se puede seguir ni saltar adelante', () => {
    component.continueFromType();
    component.goTo(2);

    expect(component.step()).toBe(1);
    expect(component.canReach(2)).toBe(false);
  });

  it('se va y se vuelve entre pasos sin perder lo escrito', () => {
    fillBusiness();
    fillAccount();
    expect(component.step()).toBe(3);

    component.goTo(1);
    expect(component.step()).toBe(1);
    expect(component.businessType()).toBe('SALON');

    // Adelante de un salto: el negocio ya es válido, así que la cuenta es alcanzable.
    component.goTo(3);
    expect(component.step()).toBe(3);
    expect(component.businessForm.controls.businessName.value).toBe('Estética Luz');
    expect(component.accountForm.controls.ownerName.value).toBe('Luz Pérez');
  });

  it('la atrás de Android retrocede un paso y en el primero deja salir', () => {
    const platform = TestBed.inject(Platform);
    let handler: (next: () => void) => void = () => undefined;
    vi.spyOn(platform.backButton, 'subscribeWithPriority').mockImplementation(
      (_priority, callback) => {
        handler = callback as (next: () => void) => void;
        return { unsubscribe: () => undefined } as ReturnType<
          typeof platform.backButton.subscribeWithPriority
        >;
      },
    );
    component.ionViewDidEnter();
    fillBusiness();
    const next = vi.fn();

    handler(next);
    expect(component.step()).toBe(2);
    handler(next);
    expect(component.step()).toBe(1);
    expect(next).not.toHaveBeenCalled();

    handler(next);
    expect(next).toHaveBeenCalled();
  });

  it('sugiere la dirección pública a partir del nombre', () => {
    component.businessForm.controls.businessName.setValue('Estética Luz & Spa');

    expect(component.businessForm.controls.slug.value).toBe('estetica-luz-spa');
    expect(component.publicUrlPreview()).toBe(
      `${window.location.origin}/n/estetica-luz-spa`,
    );
  });

  it('una dirección escrita a mano ya no la pisa el nombre', () => {
    component.onSlugInput('Mi Local');
    component.businessForm.controls.businessName.setValue('Otro nombre');

    expect(component.businessForm.controls.slug.value).toBe('mi-local');
  });

  it('no pasa a la cuenta sin nombre de negocio', () => {
    component.pickType(salon);
    component.continueFromType();
    component.continueToAccount();

    expect(component.step()).toBe(2);
    expect(component.businessForm.touched).toBe(true);
  });

  it('da de alta el negocio sin abrir sesión y pide confirmar el correo', () => {
    fillBusiness();
    fillAccount();
    component.submit();

    const request = http.expectOne(
      `${environment.apiUrl}/auth/signup-business`,
    );
    expect(request.request.body).toEqual({
      businessName: 'Estética Luz',
      businessType: 'SALON',
      slug: 'estetica-luz',
      timezone: 'America/Mazatlan',
      address: null,
      phone: null,
      ownerName: 'Luz Pérez',
      email: 'luz@example.com',
    });
    request.flush({ verificationRequired: true, email: 'luz@example.com' });
    fixture.detectChanges();

    expect(TestBed.inject(SessionService).isAuthenticated()).toBe(false);
    expect(component.sentTo()).toBe('luz@example.com');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Revisa tu correo');
  });

  it('el código válido abre el panel con la bienvenida del alta', () => {
    component.onVerified();

    expect(router.navigate).toHaveBeenCalledWith(['/admin/inicio'], {
      queryParams: { bienvenida: 1 },
      replaceUrl: true,
    });
  });

  it('con la dirección ocupada vuelve al paso del negocio a cambiarla', () => {
    fillBusiness();
    fillAccount();
    component.submit();

    http.expectOne(`${environment.apiUrl}/auth/signup-business`).flush(
      {
        type: 'ResourceConflictException',
        action: 'CONFLICT',
        code: 'BUSINESS_SLUG_TAKEN',
        message: 'Esa dirección ya está en uso. Elige otra.',
        parameters: {},
      },
      { status: 409, statusText: 'Conflict' },
    );

    expect(component.step()).toBe(2);
    expect(component.isSlugTaken()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('un correo ya registrado se avisa en el paso de la cuenta', () => {
    fillBusiness();
    fillAccount();
    component.submit();

    http.expectOne(`${environment.apiUrl}/auth/signup-business`).flush(
      {
        type: 'ResourceConflictException',
        action: 'CONFLICT',
        code: 'ACCOUNT_EMAIL_TAKEN',
        message: 'Ya existe una cuenta con ese correo. Inicia sesión.',
        parameters: {},
      },
      { status: 409, statusText: 'Conflict' },
    );

    expect(component.step()).toBe(3);
    expect(component.errorMessage()).toBe(
      'Ya existe una cuenta con ese correo. Inicia sesión.',
    );
  });
});
