/** Oferta del negocio. La duración determina el paso de la disponibilidad. */
export interface IService {
  id: string;
  business_id: string;
  name: string;
  duration_minutes: number;
  price: number | null;
  /** Tarjeta de sellos: visitas pagadas antes de la gratis; null = sin promoción. */
  loyalty_visits: number | null;
  /**
   * Hora de pared del negocio (convenio de `booking.starts_at`) en que se
   * activó la promoción por primera vez: sólo cuentan las visitas desde aquí.
   */
  loyalty_since: Date | null;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
