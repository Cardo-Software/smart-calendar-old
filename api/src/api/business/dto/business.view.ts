import type { BusinessRecord } from '../../../domain/smart_calendar/adapters/business';

/** El negocio tal como lo ve su dueño: todo el perfil y la configuración. */
export type BusinessView = BusinessRecord;

export function toBusinessView(record: BusinessRecord): BusinessView {
  return record;
}
