import type { BusinessType } from './auth.types';

/** La ficha del negocio tal como la ve y edita quien lo administra. */
export interface BusinessProfile {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  /** Zona horaria del local: es la que manda sobre días y horas. */
  timezone: string;
  address: string | null;
  phone: string | null;
  contactEmail: string | null;
  photo: string | null;
  headline: string | null;
  description: string | null;
  googleReviewUrl: string | null;
  remindersEnabled: boolean;
  /** Horas de antelación con las que sale el recordatorio. */
  reminderHoursBefore: number;
}

/** Parcial: sólo los campos presentes se modifican; los nulos borran. */
export interface UpdateBusinessProfileRequest {
  name?: string;
  timezone?: string;
  address?: string | null;
  phone?: string | null;
  contactEmail?: string | null;
  /** Data URL para subir una portada nueva, la URL actual para dejarla o
   *  null para quitarla. */
  photo?: string | null;
  headline?: string | null;
  description?: string | null;
  googleReviewUrl?: string | null;
  remindersEnabled?: boolean;
  reminderHoursBefore?: number;
}

/**
 * El horario de un restaurante: una hora de apertura y una de cierre, iguales
 * todos los días que abre. Las mesas no tienen horario propio: abren cuando
 * abre el restaurante.
 */
export interface OpeningHours {
  /** 0 = domingo ... 6 = sábado. */
  weekdays: number[];
  /** HH:MM, o null si todavía no tiene horario. */
  opensAt: string | null;
  closesAt: string | null;
  /** Cuántas mesas lo comparten; sin mesas no hay dónde guardarlo. */
  tableCount: number;
}

export interface ReplaceOpeningHoursRequest {
  weekdays: number[];
  opensAt: string;
  closesAt: string;
}
