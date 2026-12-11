/** Giro del negocio: define vocabulario y features en la interfaz. */
export type BusinessType = 'BARBERSHOP' | 'SALON' | 'SPA' | 'CLINIC' | 'RESTAURANT' | 'OTHER';

export const BUSINESS_TYPES: readonly BusinessType[] = [
  'BARBERSHOP',
  'SALON',
  'SPA',
  'CLINIC',
  'RESTAURANT',
  'OTHER',
];

/** El negocio tal como lo ve su dueño (GET /business). */
export interface Business {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  timezone: string;
  address: string | null;
  phone: string | null;
  contactEmail: string | null;
  photo: string | null;
  headline: string | null;
  description: string | null;
  googleReviewUrl: string | null;
  remindersEnabled: boolean;
  reminderHoursBefore: number;
}

/** PATCH /business: todo opcional, null borra el campo. */
export type UpdateBusinessPayload = Partial<
  Pick<
    Business,
    | 'name'
    | 'timezone'
    | 'address'
    | 'phone'
    | 'contactEmail'
    | 'photo'
    | 'headline'
    | 'description'
    | 'googleReviewUrl'
    | 'remindersEnabled'
    | 'reminderHoursBefore'
  >
>;

export type ResourceKind = 'STAFF' | 'TABLE' | 'ROOM';

/** Lo que ve un visitante en /n/:slug. */
export interface PublicResource {
  id: string;
  name: string;
  kind: ResourceKind;
  description: string | null;
  photo: string | null;
  capacity: number | null;
  /** Nombre de la zona de la mesa (terraza, primer piso…), si tiene. */
  zone: string | null;
  serviceIds: string[];
}

export interface PublicService {
  id: string;
  name: string;
  durationMinutes: number;
  price: number | null;
  /** Tarjeta de sellos: cada N visitas, la siguiente gratis; null = sin promoción. */
  loyaltyVisits: number | null;
}

export interface PublicBusiness {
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
   * El restaurante colocó alguna mesa en su plano: la reserva pregunta día y
   * hora primero y la mesa se elige sobre el plano.
   */
  hasFloorPlan: boolean;
  /** Hay asistente de reservas (IA) para los clientes con cuenta. */
  assistantAvailable: boolean;
  resources: PublicResource[];
  services: PublicService[];
}

/**
 * Lo que un negocio puede cambiar que otro tiene a la vista. El backend sólo
 * avisa del tema (`GET /public/:slug/events`); los datos se vuelven a pedir.
 */
export type BusinessChangeTopic = 'profile' | 'resources' | 'services' | 'bookings';

export const BUSINESS_CHANGE_TOPICS: readonly BusinessChangeTopic[] = [
  'profile',
  'resources',
  'services',
  'bookings',
];
