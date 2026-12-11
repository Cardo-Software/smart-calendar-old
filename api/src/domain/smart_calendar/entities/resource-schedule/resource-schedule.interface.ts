/**
 * Tramo del horario semanal de un recurso, en minutos desde medianoche.
 * Varias filas por día permiten turnos partidos.
 */
export interface IResourceSchedule {
  id: string;
  resource_id: string;
  /** Convención de Date.getDay(): 0 = domingo ... 6 = sábado. */
  weekday: number;
  start_minute: number;
  end_minute: number;
}
