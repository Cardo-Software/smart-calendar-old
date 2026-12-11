import type { NgForm } from '@angular/forms';

/**
 * Las mismas reglas que valida la API (`api/common/validation/rules.ts`),
 * para avisar antes de enviar. Van como `[pattern]` en los inputs: en texto,
 * porque `p-password` sólo acepta string, y Angular les añade `^…$`.
 */

/** 8 a 15 dígitos, con + opcional. La API recorta los espacios de los extremos. */
export const PHONE_PATTERN = String.raw`\s*\+?[0-9]{8,15}\s*`;

/** Mayúscula, minúscula, dígito y símbolo; 8 a 72 caracteres. */
export const PASSWORD_PATTERN = String.raw`(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Si un id que llega de la URL (`?mesa=`, un enlace) tiene forma de UUID,
 * como todos los de la API. Lo demás se ignora: un `../services/x` no debe
 * llegar a la ruta de ninguna petición.
 */
export function isUuid(value: string | null | undefined): value is string {
  return !!value && UUID.test(value);
}

/**
 * Al enviar con errores, marca todos los campos para que se vean: dirty pinta
 * el borde rojo de PrimeNG (`.ng-invalid.ng-dirty`) y touched los mensajes.
 * Devuelve si el formulario es válido.
 */
export function revealErrors(form: NgForm): boolean {
  if (form.valid) {
    return true;
  }

  form.control.markAllAsDirty();
  form.control.markAllAsTouched();
  return false;
}
