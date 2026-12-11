import type { RequestActor } from '../../../authentication';
import type { BookingView } from '../../dto';

/**
 * Pide al cliente que confirme, cancele o reagende, a petición del negocio
 * desde la agenda. No cambia el estado: puede repetirse.
 */
export abstract class RequestConfirmationApi {
  abstract execute(
    actor: RequestActor,
    bookingId: string,
  ): Promise<BookingView>;
}
