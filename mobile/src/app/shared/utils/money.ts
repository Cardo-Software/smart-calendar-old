/**
 * El dinero del catálogo. El backend lo guarda como DECIMAL(10,2) y lo
 * transporta en pesos con decimales, que es también lo que el admin teclea:
 * aquí sólo queda darle formato para el cliente.
 */

/** Todo el negocio cobra en pesos mexicanos: no hay catálogo multimoneda. */
const LOCALE = 'es-MX';
const CURRENCY = 'MXN';

/** El mismo tope que acota el backend, en pesos. */
export const MAX_PRICE_PESOS = 10_000;

const formatter = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
});

/** Pesos a lo que se le enseña al cliente: `150` → `$150.00`. */
export function formatPrice(pesos: number): string {
  return formatter.format(pesos);
}
