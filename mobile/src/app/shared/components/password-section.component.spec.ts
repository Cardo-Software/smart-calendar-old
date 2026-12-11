import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import type { ChangePasswordRequest } from '../../api/auth.types';
import { PasswordSectionComponent } from './password-section.component';

describe('PasswordSectionComponent', () => {
  let fixture: ComponentFixture<PasswordSectionComponent>;
  let component: PasswordSectionComponent;
  let request: ReturnType<typeof vi.fn>;

  function create(hasPassword: boolean): void {
    fixture = TestBed.createComponent(PasswordSectionComponent);
    fixture.componentRef.setInput('hasPassword', hasPassword);
    fixture.componentRef.setInput('request', request);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    request = vi.fn((_body: ChangePasswordRequest) => of(undefined));
  });

  it('sin contraseña, la pone sin pedir la actual', () => {
    create(false);
    const saved = vi.fn();
    component.saved.subscribe(saved);

    component.toggle();
    component.form.controls.newPassword.setValue('Nueva1234!');
    component.submit();

    expect(request).toHaveBeenCalledWith({ newPassword: 'Nueva1234!' });
    expect(saved).toHaveBeenCalled();
    expect(component.isOpen()).toBe(false);
  });

  it('con contraseña, pide la actual antes de mandar nada', () => {
    create(true);

    component.toggle();
    component.form.controls.newPassword.setValue('Nueva1234!');
    component.submit();

    expect(request).not.toHaveBeenCalled();

    component.form.controls.currentPassword.setValue('Actual123!');
    component.submit();

    expect(request).toHaveBeenCalledWith({
      currentPassword: 'Actual123!',
      newPassword: 'Nueva1234!',
    });
  });

  it('no manda una contraseña que no cumple las reglas', () => {
    create(false);

    component.toggle();
    component.form.controls.newPassword.setValue('corta');
    component.submit();

    expect(request).not.toHaveBeenCalled();
    expect(component.rules().some((rule) => !rule.met)).toBe(true);
  });

  it('enseña el error del backend y deja el formulario abierto', () => {
    request = vi.fn(() =>
      throwError(() => ({
        type: 'BUSINESS_RULE',
        action: 'SHOW_MESSAGE',
        code: 'INVALID_CREDENTIALS',
        message: 'La contraseña actual no es correcta.',
        parameters: {},
      })),
    );
    create(true);

    component.toggle();
    component.form.setValue({
      currentPassword: 'mala',
      newPassword: 'Nueva1234!',
    });
    component.submit();

    expect(component.errorMessage()).toBe('La contraseña actual no es correcta.');
    expect(component.isOpen()).toBe(true);
  });
});
