import type { BookingView, CreateBookingDto } from '../../dto';

export type CreateBookingCommand = CreateBookingDto;

/**
 * Quién reserva. Mostrador indica `clientId` en el comando; el cliente
 * reserva para sí mismo y su id viene del token.
 */
export interface CreateBookingActor {
  businessId: string;
  /** Presente cuando reserva el cliente. */
  clientId?: string;
}

export abstract class CreateBookingApi {
  abstract execute(
    actor: CreateBookingActor,
    command: CreateBookingCommand,
  ): Promise<BookingView>;
}
