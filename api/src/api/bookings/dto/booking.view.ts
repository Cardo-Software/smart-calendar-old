import type {
  BookingStatus,
  ResourceKind,
} from '../../../domain/smart_calendar/entities';

/** Reserva con todo lo que necesita cualquier pantalla que la muestre. */
export interface BookingView {
  id: string;
  status: BookingStatus;
  /** YYYY-MM-DD en la zona del negocio. */
  date: string;
  /** HH:MM en la zona del negocio. */
  startTime: string;
  endTime: string;
  partySize: number | null;
  notes: string | null;
  /** La visita gratis de la tarjeta de sellos: se cobra $0. */
  loyaltyReward: boolean;
  client: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    /** Sólo a un correo confirmado se le mandan avisos de la cita. */
    emailVerified: boolean;
  };
  resource: { id: string; name: string; kind: ResourceKind };
  service: {
    id: string;
    name: string;
    durationMinutes: number;
    price: number | null;
  };
  reminderSentAt: string | null;
}
