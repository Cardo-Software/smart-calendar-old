const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Si un id que llega de la URL (`?mesa=`, un enlace) tiene forma de UUID,
 * como todos los de la API. Lo demás se ignora: un `../services/x` no debe
 * llegar a la ruta de ninguna petición.
 */
export function isUuid(value: string | null | undefined): value is string {
  return !!value && UUID.test(value);
}
