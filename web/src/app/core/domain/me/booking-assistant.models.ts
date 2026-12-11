/**
 * La reserva que propone el asistente. No existe todavía: el cliente la
 * confirma con un botón que la manda a `POST /me/bookings`.
 */
export interface BookingProposal {
  resourceId: string;
  resourceName: string;
  serviceId: string;
  serviceName: string;
  date: string;
  startTime: string;
  endTime: string;
  partySize: number | null;
  notes: string | null;
  price: number | null;
}

/** Una pregunta del cliente con la respuesta del asistente. */
export interface BookingAssistantExchange {
  id: string;
  question: string;
  reply: string;
  proposal: BookingProposal | null;
  createdAt: string;
}

/** GET /me/assistant — la conversación del mes y el cupo. */
export interface BookingAssistantState {
  available: boolean;
  limit: number;
  remaining: number;
  exchanges: BookingAssistantExchange[];
}

/** POST /me/assistant */
export interface BookingAssistantReply {
  exchange: BookingAssistantExchange;
  limit: number;
  remaining: number;
}

/** Lo más largo que acepta la API por pregunta. */
export const MAX_ASSISTANT_QUESTION = 500;
