import type { ValueTransformer } from 'typeorm';

/**
 * DATETIME <-> Date, siempre en UTC. La conexión se abre con `timezone: 'Z'`
 * para que el driver no aplique el huso del servidor; este transformer
 * normaliza además los valores que llegan como string en consultas raw del
 * QueryBuilder.
 */
export const UtcDateTimeTransformer: ValueTransformer = {
  to: (value: Date | null | undefined): Date | null | undefined => value,
  from: (value: Date | string | null): Date | null => {
    if (value === null || value === undefined) {
      return null;
    }

    if (value instanceof Date) {
      return value;
    }

    // "YYYY-MM-DD HH:MM:SS(.mmm)" sin zona: se interpreta como UTC.
    return new Date(`${value.replace(' ', 'T')}Z`);
  },
};
