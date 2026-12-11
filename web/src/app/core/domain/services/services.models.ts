export interface Service {
  id: string;
  name: string;
  durationMinutes: number;
  price: number | null;
  /** Tarjeta de sellos: cada N visitas atendidas, la siguiente gratis; null = sin promoción. */
  loyaltyVisits: number | null;
  /** Recursos que lo ofrecen. */
  resourceIds: string[];
}

/** Límites de la tarjeta de sellos; los mismos que valida la API. */
export const LOYALTY_VISITS_MIN = 2;
export const LOYALTY_VISITS_MAX = 20;

export interface CreateServicePayload {
  name: string;
  durationMinutes: number;
  price?: number | null;
  loyaltyVisits?: number | null;
  resourceIds?: string[];
}

export type UpdateServicePayload = Partial<CreateServicePayload>;
