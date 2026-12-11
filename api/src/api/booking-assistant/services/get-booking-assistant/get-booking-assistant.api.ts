import type { RequestActor } from '../../../authentication';
import type { BookingAssistantView } from '../../dto';

/** La conversación del mes con el asistente y cuántas preguntas le quedan. */
export abstract class GetBookingAssistantApi {
  abstract execute(actor: RequestActor): Promise<BookingAssistantView>;
}
