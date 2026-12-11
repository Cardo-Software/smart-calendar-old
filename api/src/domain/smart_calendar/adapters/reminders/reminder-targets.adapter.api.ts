import type { ReminderTarget } from './reminder.records';

/**
 * Puerto de lectura del cron de recordatorios.
 *
 * `candidates` devuelve las reservas vivas sin recordatorio cuyo inicio cae
 * dentro de la ventana de su negocio con un margen generoso; el caso de uso
 * afina la comparación por zona horaria, que SQL no puede hacer sin las
 * tablas de husos cargadas.
 */
export abstract class ReminderTargetsApi {
  abstract candidates(now: Date): Promise<ReminderTarget[]>;
}
