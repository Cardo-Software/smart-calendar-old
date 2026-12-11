/**
 * Cómo se habla del horario de quien atiende: una persona (o una cabina)
 * tiene su jornada, en tramos. Las mesas no pasan por aquí: abren cuando
 * abre el restaurante, y ese horario está en Mi negocio.
 */
export interface ScheduleWording {
  title: string;
  hint: string;
  /** El botón que añade una franja al día. */
  entry: string;
  /** La primera franja de un día cerrado. */
  newEntry: { startTime: string; endTime: string };
  save: string;
}

export const SCHEDULE_WORDING: ScheduleWording = {
  title: 'Horario semanal',
  hint: 'Varios tramos por día permiten turnos partidos. Sin tramos, el día queda cerrado.',
  entry: 'Tramo',
  newEntry: { startTime: '09:00', endTime: '18:00' },
  save: 'Guardar',
};
