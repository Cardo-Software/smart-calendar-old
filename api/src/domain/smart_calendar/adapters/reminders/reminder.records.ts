import type { BookingStatus, BusinessType } from '../../entities';

/**
 * Todo lo que hace falta para redactar y enviar un recordatorio, en una sola
 * lectura: la reserva, a quién va, con quién es y de qué negocio.
 */
export interface ReminderTarget {
  readonly bookingId: string;
  readonly status: BookingStatus;
  /** Hora local del negocio codificada como UTC (convenio del proyecto). */
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly partySize: number | null;
  readonly client: {
    readonly id: string;
    readonly name: string;
    readonly email: string | null;
    /** Sin correo confirmado no hay recordatorio. */
    readonly emailVerified: boolean;
  };
  readonly resource: { readonly id: string; readonly name: string };
  readonly service: { readonly id: string; readonly name: string };
  readonly business: {
    readonly id: string;
    readonly slug: string;
    readonly name: string;
    readonly type: BusinessType;
    readonly timezone: string;
    readonly reminderHoursBefore: number;
  };
}
