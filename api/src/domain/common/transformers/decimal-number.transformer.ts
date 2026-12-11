import type { ValueTransformer } from 'typeorm';

/**
 * DECIMAL <-> number. mysql2 entrega los decimales como string para no
 * perder precisión; para importes de dos decimales un number basta.
 */
export const DecimalNumberTransformer: ValueTransformer = {
  to: (value: number | null | undefined): string | null | undefined =>
    value === undefined ? undefined : value === null ? null : value.toFixed(2),
  from: (value: string | number | null): number | null =>
    value === null ? null : Number(value),
};
