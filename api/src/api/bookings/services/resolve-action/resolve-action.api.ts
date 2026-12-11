import type { BookingView } from '../../dto';

/** Resultado del enlace: la reserva y el slug para volver a su negocio. */
export interface ResolvedAction {
  booking: BookingView;
  businessSlug: string;
}

/** Confirma o cancela desde el enlace firmado del correo. */
export abstract class ResolveBookingActionApi {
  abstract execute(token: string): Promise<ResolvedAction>;
}
