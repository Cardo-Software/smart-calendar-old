/**
 * Pasos del asistente de reserva. Primero qué servicio y luego con quién: el
 * cliente sabe a qué viene y sólo ve a quien lo ofrece. Sólo aparecen los
 * pasos que tiene que contestar: un restaurante empieza por los comensales,
 * una ficha o tarjeta que ya fija el recurso se salta su paso, y un servicio
 * fijado o único no se pregunta.
 *
 * Un restaurante con plano pregunta día y hora antes que la mesa: así el
 * plano muestra qué mesas están libres a esa hora (`table`).
 */
export type BookingStep = 'party' | 'resource' | 'service' | 'datetime' | 'table' | 'confirm';

export interface BookingStepsOptions {
  /** Restaurantes: los comensales filtran las mesas, así que van primero. */
  asksPartySize: boolean;
  lockedResourceId: string | null;
  lockedServiceId: string | null;
  /** Sólo hay un servicio posible: queda elegido solo y no hay nada que preguntar. */
  singleService?: boolean;
  /** La mesa se elige sobre el plano, después de la hora. */
  floorPlan?: boolean;
}

export function bookingSteps(options: BookingStepsOptions): BookingStep[] {
  const steps: BookingStep[] = [];
  const onPlan = !!options.floorPlan && !options.lockedResourceId;

  if (options.asksPartySize) {
    steps.push('party');
  }

  if (!options.lockedServiceId && !options.singleService) {
    steps.push('service');
  }

  if (onPlan) {
    steps.push('datetime', 'table', 'confirm');
    return steps;
  }

  if (!options.lockedResourceId) {
    steps.push('resource');
  }

  steps.push('datetime', 'confirm');

  return steps;
}
