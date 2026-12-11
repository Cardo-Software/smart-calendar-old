/**
 * Quién actúa sobre la reserva.
 *
 *   - Mostrador (OWNER/STAFF): cualquier reserva de su negocio.
 *   - Cliente: sólo las suyas; una ajena responde 404, no 403, para no
 *     revelar su existencia.
 */
export interface BookingScope {
  businessId: string;
  /** Presente cuando actúa el cliente. */
  clientId?: string;
}
