export interface PendingBookingDraft {
  barberId: string;
  serviceId: string;
  /** "YYYY-MM-DD" en hora local. */
  date: string;
  startTime: string;
}
