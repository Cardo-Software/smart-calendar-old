/**
 * Zona de un restaurante (terraza, primer piso...) que agrupa mesas. Puede
 * abrir a otra hora que el restaurante; sin horario, sigue el suyo.
 */
export interface ITableZone {
  id: string;
  business_id: string;
  name: string;
  /** Minutos desde medianoche; null en los tres = sigue al restaurante. */
  opens_minute: number | null;
  closes_minute: number | null;
  /** Días que abre: bit 0 = domingo ... bit 6 = sábado. */
  open_weekdays: number | null;
  /** Tamaño del plano en celdas; null = nunca se guardó. */
  plan_cols: number | null;
  plan_rows: number | null;
  created_at: Date;
  updated_at: Date;
}
