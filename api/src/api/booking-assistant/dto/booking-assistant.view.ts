/**
 * La reserva que propone el asistente. No está creada: el cliente la
 * confirma con un botón que la manda a `POST /me/bookings`.
 */
export interface BookingProposalView {
  resourceId: string;
  resourceName: string;
  serviceId: string;
  serviceName: string;
  /** YYYY-MM-DD en la zona del negocio. */
  date: string;
  /** HH:MM en la zona del negocio. */
  startTime: string;
  endTime: string;
  partySize: number | null;
  notes: string | null;
  price: number | null;
}

/** Una pregunta del cliente con la respuesta del asistente. */
export interface BookingAssistantExchangeView {
  id: string;
  question: string;
  reply: string;
  proposal: BookingProposalView | null;
  createdAt: string;
}

/** `GET /me/assistant`: la conversación del mes y el cupo. */
export interface BookingAssistantView {
  /** Hay clave de Claude: sin ella el chat no se ofrece. */
  available: boolean;
  /** Preguntas por mes. */
  limit: number;
  remaining: number;
  exchanges: BookingAssistantExchangeView[];
}

/** `POST /me/assistant`: la respuesta nueva y el cupo que queda. */
export interface BookingAssistantReplyView {
  exchange: BookingAssistantExchangeView;
  limit: number;
  remaining: number;
}
