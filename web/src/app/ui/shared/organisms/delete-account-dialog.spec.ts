import { TestBed } from '@angular/core/testing';
import { type Observable, of, throwError } from 'rxjs';

import type { DeletionRequestResult } from '../../../core/domain/account/account.models';
import { DeleteAccountDialog } from './delete-account-dialog';

describe('DeleteAccountDialog', () => {
  function setup(response: () => Observable<DeletionRequestResult>) {
    const fixture = TestBed.createComponent(DeleteAccountDialog);
    const request = vi.fn(() => response());
    fixture.componentRef.setInput('description', 'Se borra todo.');
    fixture.componentRef.setInput('request', request);
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    const dialog = fixture.componentInstance;
    const deleted = vi.fn();
    dialog.deleted.subscribe(deleted);

    return { fixture, dialog, request, deleted };
  }

  it('con correo, se queda abierto diciendo a dónde llegó el enlace', () => {
    const { dialog, request, deleted } = setup(() =>
      of({ status: 'EMAIL_SENT', email: 'maria@example.com' }),
    );

    dialog['password'].set('Correcta1!');
    dialog['submit']();

    expect(request).toHaveBeenCalledWith('Correcta1!');
    expect(dialog['sentTo']()).toBe('maria@example.com');
    expect(dialog.visible()).toBe(true);
    expect(deleted).not.toHaveBeenCalled();
  });

  it('si se borró en el momento, se cierra y avisa para cerrar la sesión', () => {
    const { dialog, deleted } = setup(() => of({ status: 'DELETED' }));

    dialog['password'].set('Correcta1!');
    dialog['submit']();

    expect(dialog.visible()).toBe(false);
    expect(deleted).toHaveBeenCalledTimes(1);
  });

  it('con la contraseña errónea enseña el error y no avisa', () => {
    const { dialog, deleted } = setup(() =>
      throwError(() => ({
        status: 422,
        type: 'BUSINESS_RULE',
        action: 'SHOW_MESSAGE',
        code: 'INVALID_CREDENTIALS',
        message: 'La contraseña no es correcta.',
        parameters: {},
      })),
    );

    dialog['password'].set('mala');
    dialog['submit']();

    expect(dialog['errorText']()).toBeTruthy();
    expect(deleted).not.toHaveBeenCalled();
  });

  it('sin contraseña no llama al servidor', () => {
    const { dialog, request } = setup(() => of({ status: 'DELETED' }));

    dialog['submit']();

    expect(request).not.toHaveBeenCalled();
  });
});
