/** Reglas de formato compartidas por DTO y specs. */

/** 8 a 15 dígitos, con + opcional. Se guarda tal cual llega, ya recortado. */
export const PHONE_PATTERN = /^\+?[0-9]{8,15}$/;
export const PHONE_MESSAGE =
  'phone must be 8 to 15 digits, optionally prefixed with +';

/** Mayúscula, minúscula, dígito y símbolo; 8 a 72 caracteres (límite bcrypt). */
export const PASSWORD_PATTERN =
  /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
export const PASSWORD_MESSAGE =
  'password must include at least one uppercase letter, one lowercase letter, one number, and one special character';

/** Slug público del negocio: minúsculas, dígitos y guiones, 3 a 60. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])?$/;
export const SLUG_MESSAGE =
  'slug must be 3-60 lowercase letters, digits or hyphens, without leading or trailing hyphen';
