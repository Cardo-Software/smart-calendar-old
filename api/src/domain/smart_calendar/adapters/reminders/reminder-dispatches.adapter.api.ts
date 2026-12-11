/** Puerto de escritura del cron: marca el recordatorio como resuelto. */
export abstract class ReminderDispatchesApi {
  abstract markSent(bookingId: string, at: Date): Promise<void>;
}
