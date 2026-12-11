/** Giro del negocio: define vocabulario y features en la interfaz. */
export const BusinessType = {
  BARBERSHOP: 'BARBERSHOP',
  SALON: 'SALON',
  SPA: 'SPA',
  CLINIC: 'CLINIC',
  RESTAURANT: 'RESTAURANT',
  OTHER: 'OTHER',
} as const;

export type BusinessType = (typeof BusinessType)[keyof typeof BusinessType];

export const BUSINESS_TYPES = Object.values(BusinessType);

/** El tenant. Todo dato de negocio cuelga de aquí por `business_id`. */
export interface IBusiness {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  /** Zona IANA, p. ej. "America/Mexico_City". */
  timezone: string;
  address: string | null;
  phone: string | null;
  contact_email: string | null;
  /** URL pública de la portada (en el bucket). Las aún sin migrar siguen
   *  siendo data URL. */
  photo: string | null;
  headline: string | null;
  description: string | null;
  google_review_url: string | null;
  reminders_enabled: boolean;
  reminder_hours_before: number;
  /**
   * Horario del restaurante, en minutos desde medianoche y con los días como
   * máscara (bit 0 = domingo). Null mientras no tenga; los demás giros no lo
   * usan.
   */
  opens_minute: number | null;
  closes_minute: number | null;
  open_weekdays: number | null;
  /** Tamaño del plano en celdas; null = nunca se guardó. */
  plan_cols: number | null;
  plan_rows: number | null;
  /** Nombre del plano de las mesas sin zona; null = el de por defecto. */
  plan_name: string | null;
  created_at: Date;
  updated_at: Date;
}
