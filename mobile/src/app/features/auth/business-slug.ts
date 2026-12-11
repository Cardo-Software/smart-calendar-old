/**
 * La dirección pública que sugiere un nombre: minúsculas, sin acentos y con
 * guiones. El backend la valida con la misma regla.
 */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
