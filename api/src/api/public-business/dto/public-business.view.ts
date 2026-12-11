import type {
  BusinessType,
  ResourceKind,
} from '../../../domain/smart_calendar/entities';

export interface PublicResourceView {
  id: string;
  name: string;
  kind: ResourceKind;
  description: string | null;
  photo: string | null;
  capacity: number | null;
  /** Zona de la mesa (terraza, primer piso...), si tiene. */
  zone: string | null;
  /** Servicios que ofrece; el formulario filtra por aquí. */
  serviceIds: string[];
}

export interface PublicServiceView {
  id: string;
  name: string;
  durationMinutes: number;
  price: number | null;
  /** Tarjeta de sellos: cada N visitas, la siguiente gratis; null = sin promoción. */
  loyaltyVisits: number | null;
}

/** Todo lo que necesita la página pública `/n/:slug` en una llamada. */
export interface PublicBusinessView {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  timezone: string;
  address: string | null;
  phone: string | null;
  photo: string | null;
  headline: string | null;
  description: string | null;
  googleReviewUrl: string | null;
  /**
   * El restaurante colocó alguna mesa en su plano: la reserva pide fecha y
   * hora primero y la mesa se elige sobre el plano.
   */
  hasFloorPlan: boolean;
  /** Hay asistente de reservas (Claude) para los clientes con cuenta. */
  assistantAvailable: boolean;
  resources: PublicResourceView[];
  services: PublicServiceView[];
}
