import type { AbstractControl, ValidationErrors } from '@angular/forms';

export const PASSWORD_MIN_LENGTH = 8;

/** Una regla de la contraseña y si la que se está escribiendo la cumple. */
export interface PasswordRule {
  label: string;
  met: boolean;
}

/**
 * Las mismas cuatro reglas que exige el backend, para poder irlas marcando
 * al poner o cambiar la contraseña desde el perfil o desde Mi negocio.
 */
export function passwordComplexityValidator(
  control: AbstractControl<string>,
): ValidationErrors | null {
  const value = control.value ?? '';
  const errors: ValidationErrors = {};

  if (!/[a-z]/.test(value)) {
    errors['lowercase'] = true;
  }
  if (!/[A-Z]/.test(value)) {
    errors['uppercase'] = true;
  }
  if (!/[0-9]/.test(value)) {
    errors['number'] = true;
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    errors['specialChar'] = true;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}

/** Las reglas, en el orden en que se enseñan bajo el campo. */
export function describePasswordRules(value: string): PasswordRule[] {
  return [
    { label: 'Al menos 8 caracteres', met: value.length >= PASSWORD_MIN_LENGTH },
    { label: 'Una letra mayúscula', met: /[A-Z]/.test(value) },
    { label: 'Una letra minúscula', met: /[a-z]/.test(value) },
    { label: 'Un número', met: /[0-9]/.test(value) },
    { label: 'Un carácter especial', met: /[^A-Za-z0-9]/.test(value) },
  ];
}
