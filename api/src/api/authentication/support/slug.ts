import { SLUG_PATTERN } from '../../common/validation';

const MAX_SLUG_LENGTH = 60;

/**
 * "Estética Luz & Sol" -> "estetica-luz-sol". Quita acentos, deja sólo
 * [a-z0-9-] y recorta a 60. Devuelve "negocio" si no queda nada usable.
 */
export function slugify(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');

  return base.length >= 3
    ? base
    : base
      ? `${base}-negocio`.slice(0, MAX_SLUG_LENGTH)
      : 'negocio';
}

/**
 * Añade un sufijo numérico manteniendo el límite de longitud:
 * "estetica-luz" + 2 -> "estetica-luz-2".
 */
export function withSuffix(slug: string, attempt: number): string {
  const suffix = `-${attempt}`;

  return `${slug.slice(0, MAX_SLUG_LENGTH - suffix.length)}${suffix}`;
}

export function isValidSlug(value: string): boolean {
  return SLUG_PATTERN.test(value);
}
