import type { Observable } from 'rxjs';

export interface MyProfileView {
  id: string;
  name: string;
  phone: string;
  email: string | null;
}

export interface UpdateMyProfileRequest {
  name: string;
  phone: string;
  /** Canal de las notificaciones de cita (confirmada, reagendada, cancelada). */
  email?: string;
}

export abstract class MyProfileApi {
  abstract get(): Observable<MyProfileView>;
  abstract update(request: UpdateMyProfileRequest): Observable<MyProfileView>;
}
