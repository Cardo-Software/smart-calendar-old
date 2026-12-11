import type { BusinessType } from '../../entities';

/** Negocio tal como lo consumen las features (sin columnas de auditoría). */
export interface BusinessRecord {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly type: BusinessType;
  readonly timezone: string;
  readonly address: string | null;
  readonly phone: string | null;
  readonly contactEmail: string | null;
  readonly photo: string | null;
  readonly headline: string | null;
  readonly description: string | null;
  readonly googleReviewUrl: string | null;
  readonly remindersEnabled: boolean;
  readonly reminderHoursBefore: number;
}
