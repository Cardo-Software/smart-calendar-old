/** Transformaciones de entrada compartidas por los DTO (class-transformer). */

export const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Los emails se normalizan a minúsculas en registro Y en login, para que la
 * unicidad no dependa de la colación de MySQL.
 */
export const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Cadena vacía -> null, para campos opcionales que el formulario envía vacíos. */
export const emptyToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && value.trim() === '' ? null : value;
