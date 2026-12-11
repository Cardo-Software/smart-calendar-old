import type { ValueTransformer } from 'typeorm';

/** TINYINT(1) <-> boolean. mysql2 devuelve 0/1 como número. */
export const BooleanTinyintTransformer: ValueTransformer = {
  to: (value: boolean | undefined): number | undefined =>
    value === undefined ? undefined : value ? 1 : 0,
  from: (value: number | boolean | null): boolean =>
    value === true || value === 1,
};
