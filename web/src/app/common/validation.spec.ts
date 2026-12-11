import { FormControl, NgForm, Validators } from '@angular/forms';

import { PASSWORD_PATTERN, PHONE_PATTERN, isUuid, revealErrors } from './validation';

function formWith(value: string): { form: NgForm; email: FormControl<string | null> } {
  const form = new NgForm([], []);
  const email = new FormControl(value, [Validators.required, Validators.email]);
  form.control.addControl('email', email);

  return { form, email };
}

describe('revealErrors', () => {
  it('marca los campos como dirty y touched si hay errores', () => {
    const { form, email } = formWith('');

    expect(revealErrors(form)).toBe(false);
    expect(email.dirty).toBe(true);
    expect(email.touched).toBe(true);
  });

  it('deja el formulario como estaba si es válido', () => {
    const { form, email } = formWith('ana@correo.com');

    expect(revealErrors(form)).toBe(true);
    expect(email.dirty).toBe(false);
    expect(email.touched).toBe(false);
  });
});

describe('patrones', () => {
  const matches = (pattern: string, value: string) =>
    Validators.pattern(pattern)(new FormControl(value)) === null;

  it('teléfono: 8 a 15 dígitos con + opcional', () => {
    expect(matches(PHONE_PATTERN, '+526691234567')).toBe(true);
    expect(matches(PHONE_PATTERN, ' 6691234567 ')).toBe(true);
    expect(matches(PHONE_PATTERN, '1234567')).toBe(false);
    expect(matches(PHONE_PATTERN, '669 123 4567')).toBe(false);
  });

  it('contraseña: mayúscula, minúscula, número y símbolo', () => {
    expect(matches(PASSWORD_PATTERN, 'Segura#2026')).toBe(true);
    expect(matches(PASSWORD_PATTERN, 'Seg#1')).toBe(false);
    expect(matches(PASSWORD_PATTERN, 'segura#2026')).toBe(false);
    expect(matches(PASSWORD_PATTERN, 'Segura2026')).toBe(false);
  });
});

describe('isUuid', () => {
  it('acepta un id de la API y rechaza lo demás', () => {
    expect(isUuid('1035f6ed-bc41-4abf-9f8f-f1a5b39f4a4b')).toBe(true);
    expect(isUuid('1035F6ED-BC41-4ABF-9F8F-F1A5B39F4A4B')).toBe(true);
    expect(isUuid('../services/1035f6ed-bc41-4abf-9f8f-f1a5b39f4a4b')).toBe(false);
    expect(isUuid('1035f6ed-bc41-4abf-9f8f-f1a5b39f4a4b/x')).toBe(false);
    expect(isUuid('')).toBe(false);
    expect(isUuid(null)).toBe(false);
  });
});
