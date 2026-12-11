import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { AlertButton } from '@ionic/angular/standalone';
import { type Observable, of, throwError } from 'rxjs';

import type { DeletionRequestResult } from '../../api/account-deletion.types';
import { DeleteAccountAlertComponent } from './delete-account-alert.component';

describe('DeleteAccountAlertComponent', () => {
  let fixture: ComponentFixture<DeleteAccountAlertComponent>;
  let component: DeleteAccountAlertComponent;

  function create(
    response: () => Observable<DeletionRequestResult>,
    requiresPassword = true,
  ) {
    const request = vi.fn(() => response());
    fixture = TestBed.createComponent(DeleteAccountAlertComponent);
    fixture.componentRef.setInput('message', 'Se borra todo.');
    fixture.componentRef.setInput('requiresPassword', requiresPassword);
    fixture.componentRef.setInput('request', request);
    component = fixture.componentInstance;
    fixture.detectChanges();

    return request;
  }

  /** Lo que haría Ionic al tocar el botón de eliminar con lo escrito. */
  function confirmWith(password: string): unknown {
    const button = component.buttons()[1] as AlertButton & {
      handler: (data: { password: string }) => unknown;
    };
    return button.handler({ password });
  }

  it('sin contraseña la alerta se queda abierta y no llama al servidor', () => {
    const request = create(() => of({ status: 'DELETED' }));

    expect(confirmWith('  ')).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('sin contraseña puesta no la pide: el enlace del correo confirma', () => {
    const request = create(
      () => of({ status: 'EMAIL_SENT', email: 'maria@example.com' }),
      false,
    );
    const button = component.buttons()[1] as AlertButton & {
      handler: (data: undefined) => unknown;
    };

    expect(component.inputs()).toEqual([]);
    expect(button.handler(undefined)).toBe(true);
    expect(request).toHaveBeenCalledWith(undefined);
  });

  it('con correo, dice a dónde llegó el enlace', () => {
    const request = create(() =>
      of({ status: 'EMAIL_SENT', email: 'maria@example.com' }),
    );

    confirmWith('Correcta1!');

    expect(request).toHaveBeenCalledWith('Correcta1!');
    expect(component.result()?.header).toBe('Revisa tu correo');
    expect(component.result()?.message).toContain('maria@example.com');
  });

  it('si se borró en el momento, avisa para cerrar la sesión', () => {
    create(() => of({ status: 'DELETED' }));
    const deleted = vi.fn();
    component.deleted.subscribe(deleted);

    confirmWith('Correcta1!');

    expect(deleted).toHaveBeenCalledTimes(1);
    expect(component.result()).toBeNull();
  });

  it('enseña el error del servidor', () => {
    create(() =>
      throwError(() => ({
        type: 'BUSINESS_RULE',
        action: 'SHOW_MESSAGE',
        code: 'INVALID_CREDENTIALS',
        message: 'La contraseña no es correcta.',
        parameters: {},
      })),
    );

    confirmWith('mala');

    expect(component.result()).toEqual({
      header: 'No se pudo',
      message: 'La contraseña no es correcta.',
    });
  });
});
