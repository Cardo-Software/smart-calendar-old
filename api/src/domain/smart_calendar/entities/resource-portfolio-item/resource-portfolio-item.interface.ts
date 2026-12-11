/** Par de fotos antes/después que muestra el trabajo de un recurso. */
export interface IResourcePortfolioItem {
  id: string;
  resource_id: string;
  before_photo: string;
  after_photo: string;
  /** Orden de aparición; se reescribe completo en cada guardado. */
  sort_order: number;
  created_at: Date;
}
