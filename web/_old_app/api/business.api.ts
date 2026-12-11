import type { Observable } from 'rxjs';

export interface BusinessProfileView {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  googleReviewUrl: string | null;
  /** Foto del local que encabeza la pantalla de inicio del cliente. */
  photo: string | null;
  /** Titular corto de esa pantalla. */
  headline: string | null;
  /** Descripción breve bajo el titular. */
  description: string | null;
}

export interface UpdateBusinessProfileRequest {
  name?: string;
  address?: string;
  phone?: string | null;
  googleReviewUrl?: string | null;
  photo?: string | null;
  headline?: string | null;
  description?: string | null;
}

export abstract class BusinessApi {
  abstract getProfile(): Observable<BusinessProfileView>;
  abstract updateProfile(
    request: UpdateBusinessProfileRequest,
  ): Observable<BusinessProfileView>;
}
