import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { LandingPage } from './landing.page';

describe('LandingPage', () => {
  let component: LandingPage;
  let fixture: ComponentFixture<LandingPage>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LandingPage);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('enseña los seis giros que acepta el alta', () => {
    const names = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.landing-verticals__name',
      ),
    ).map((element) => element.textContent?.trim());

    expect(names).toEqual([
      'Barbería',
      'Estética / Salón',
      'Spa',
      'Clínica / Consultorio',
      'Restaurante',
      'Otro negocio',
    ]);
  });

  it('crear mi negocio lleva al alta', () => {
    component.goToSignup();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/registrar-negocio');
  });

  it('iniciar sesión lleva a la entrada del panel', () => {
    component.goToLogin();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('la demo abre la página pública del negocio de ejemplo', () => {
    component.goToDemo();

    expect(router.navigateByUrl).toHaveBeenCalledWith(
      `/n/${environment.demoBusinessSlug}`,
    );
  });
});
