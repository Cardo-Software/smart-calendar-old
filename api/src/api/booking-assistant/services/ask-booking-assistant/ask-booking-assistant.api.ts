import type { RequestActor } from '../../../authentication';
import type {
  AskBookingAssistantDto,
  BookingAssistantReplyView,
} from '../../dto';

/**
 * Una pregunta del cliente al asistente de reservas (Claude). Cuenta para el
 * tope del mes; si el asistente falla, no cuenta. Nunca crea la reserva: a
 * lo más la propone para que el cliente la confirme.
 */
export abstract class AskBookingAssistantApi {
  abstract execute(
    actor: RequestActor,
    dto: AskBookingAssistantDto,
  ): Promise<BookingAssistantReplyView>;
}
