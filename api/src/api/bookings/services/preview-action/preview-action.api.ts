import type { BookingView } from '../../dto';
import type { BookingAction } from '../../support/booking-action-token.service';

/** Lo que ve el cliente antes de decidir: la reserva y qué haría el botón. */
export interface ActionPreview {
  booking: BookingView;
  action: BookingAction;
  businessName: string;
  businessSlug: string;
  /** Falso si la reserva ya no admite esa acción (ya confirmada, cancelada…). */
  applicable: boolean;
}

/**
 * Lee la reserva del enlace firmado SIN cambiarla. El GET del correo muestra
 * esta vista con un botón; el cambio real viaja por POST, para que los
 * escáneres de enlaces del correo no confirmen ni cancelen nada solos.
 */
export abstract class PreviewBookingActionApi {
  abstract execute(token: string): Promise<ActionPreview>;
}
