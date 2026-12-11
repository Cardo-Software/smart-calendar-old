/** Un tramo del día, sin el día: lo pone la tarjeta en la que está. */
export interface DayEntry {
  startTime: string;
  endTime: string;
}

/**
 * Cómo habla el editor de horario: una persona (o una cabina) tiene su
 * jornada, con tramos y un descanso para comer. Las mesas no pasan por aquí:
 * abren cuando abre el restaurante, y ese horario está en Negocio › Horario.
 */
export interface ScheduleWording {
  title: string;
  hint: string;
  /** El botón que añade una franja al día: "Tramo", "Turno". */
  entry: string;
  /** El hueco entre dos franjas: "Descanso", "Pausa". */
  gap: string;
  /** Para las etiquetas de accesibilidad de las dos horas de una franja. */
  startLabel: string;
  endLabel: string;
  /** La primera franja de un día cerrado. */
  newEntry: DayEntry;
  /** El hueco que se propone al abrirlo. */
  newGap: { start: string; end: string };
  save: string;
}

/** Una jornada de oficina con la hora de comer. */
export const SCHEDULE_WORDING: ScheduleWording = {
  title: 'Horario semanal',
  hint:
    'Los tramos son las horas en que atiende; sin tramos, el día queda ' +
    'cerrado. Con «Descanso» le apartas un rato para comer o salir.',
  entry: 'Tramo',
  gap: 'Descanso',
  startLabel: 'Entrada',
  endLabel: 'Salida',
  newEntry: { startTime: '09:00', endTime: '18:00' },
  newGap: { start: '14:00', end: '15:00' },
  save: 'Guardar horario',
};
