export interface AvailabilitySlotView {
  startTime: string;
  endTime: string;
}

export interface AvailabilityView {
  date: string;
  resourceId: string;
  serviceId: string;
  /** Duración del servicio elegido: define el paso entre horas. */
  durationMinutes: number;
  slots: AvailabilitySlotView[];
}

/** Primer hueco libre de un recurso en los próximos días. */
export interface NextAvailableSlotView {
  date: string;
  startTime: string;
  serviceId: string;
  serviceName: string;
}
