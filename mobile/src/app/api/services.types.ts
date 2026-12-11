/**
 * Servicio del catálogo del negocio.
 *
 * Ya no cuelga de un recurso: el catálogo es del negocio y cada recurso
 * declara cuáles de ellos ofrece, así que aquí viaja la lista de los que lo
 * dan en vez de un único dueño.
 */
export interface Service {
  id: string;
  name: string;
  /** Duración estimada; marca el paso de la rejilla de horas. */
  durationMinutes: number;
  /**
   * Pesos con decimales, o `null` si no se le ha puesto precio: al cliente se
   * le enseña el servicio sin costo, no un $0.00 que no es cierto.
   */
  price: number | null;
  /** Quiénes lo ofrecen. Vacío: no lo da nadie y no se puede reservar. */
  resourceIds: string[];
}

export interface CreateServiceRequest {
  name: string;
  /** El backend lo acota entre 5 minutos y 8 horas. */
  durationMinutes: number;
  /** Pesos, o `null` para darlo de alta sin precio anunciado. */
  price?: number | null;
  /** Quiénes lo ofrecen desde el primer día. */
  resourceIds?: string[];
}

/** Parcial: sólo los campos presentes se modifican. */
export interface UpdateServiceRequest {
  name?: string;
  durationMinutes?: number;
  /** `null` borra el precio; ausente lo deja como estaba. */
  price?: number | null;
  resourceIds?: string[];
}
