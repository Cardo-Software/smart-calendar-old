import type { BusinessType } from './auth.types';

/** Qué se reserva: una persona, una mesa o una sala. */
export type ResourceKind = 'STAFF' | 'TABLE' | 'ROOM';

/** Un tramo de trabajo dentro de la semana. */
export interface ScheduleEntry {
  /** 0 = domingo … 6 = sábado, igual que Date.getDay(). */
  weekday: number;
  /** HH:MM. */
  startTime: string;
  endTime: string;
}

/** Un recurso del escaparate: en una barbería, el barbero. */
export interface PublicResource {
  id: string;
  name: string;
  kind: ResourceKind;
  /** Especialidad o nota corta; null si el negocio no la puso. */
  description: string | null;
  photo: string | null;
  /** Comensales que admite; sólo tiene sentido en mesas. */
  capacity: number | null;
  /** Nombre de la zona de la mesa (terraza, primer piso…), si tiene. */
  zone: string | null;
  /** Qué servicios ofrece: es lo que filtra el paso del asistente. */
  serviceIds: string[];
}

/**
 * Servicio del catálogo del negocio.
 *
 * Ya no cuelga de un recurso: el negocio tiene su catálogo y cada recurso
 * declara cuáles de ellos ofrece.
 */
export interface PublicService {
  id: string;
  name: string;
  /** Su duración marca el paso de la rejilla de horas. */
  durationMinutes: number;
  /**
   * En pesos con decimales, o `null` si no se le ha puesto precio: al cliente
   * se le enseña el servicio sin costo, no un $0.00 que no es cierto.
   */
  price: number | null;
}

/**
 * Todo el escaparate en una sola llamada: la ficha del local, quién atiende
 * y qué se puede pedir. Es lo único que un visitante sin cuenta necesita para
 * mirar y elegir; la cuenta sólo hace falta para confirmar.
 */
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
  /** Enlace a las reseñas de Google; null si el negocio no lo puso. */
  googleReviewUrl: string | null;
  /**
   * El restaurante colocó alguna mesa en su plano: la reserva pregunta día y
   * hora primero y la mesa se elige sobre el plano.
   */
  hasFloorPlan: boolean;
  resources: PublicResource[];
  services: PublicService[];
}

/** Un antes y un después del trabajo de un recurso. */
export interface PortfolioItem {
  id: string;
  beforePhoto: string;
  afterPhoto: string;
}

/** El hueco libre más próximo de un recurso, para su tarjeta. */
export interface NextAvailableSlot {
  date: string;
  startTime: string;
  serviceId: string;
  serviceName: string;
}

/**
 * Qué cambió en el negocio mientras se miraba: la ficha, quién atiende, el
 * catálogo o las citas (y con ellas las horas libres).
 */
export type BusinessChangeTopic = 'profile' | 'resources' | 'services' | 'bookings';

export const BUSINESS_CHANGE_TOPICS: readonly BusinessChangeTopic[] = [
  'profile',
  'resources',
  'services',
  'bookings',
];
