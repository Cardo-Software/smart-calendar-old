/**
 * Una pregunta del cliente al asistente de reservas, con su respuesta. Las
 * filas del mes son la conversación y el contador del tope mensual.
 */
export interface IClientAssistantMessage {
  id: string;
  business_id: string;
  client_id: string;
  /** Mes de la pregunta (`YYYY-MM`) en la zona del negocio. */
  period: string;
  question: string;
  /** Null mientras el asistente contesta. */
  reply: string | null;
  /** La reserva que propuso, tal como se le mostró al cliente. */
  proposal: Record<string, unknown> | null;
  created_at: Date;
}
