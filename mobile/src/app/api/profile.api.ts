import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  DeletionRequest,
  DeletionRequestResult,
} from './account-deletion.types';
import type { MyProfile, UpdateMyProfileRequest } from './profile.types';

/** La ficha del propio cliente. El negocio sale de la sesión, no de la URL. */
@Injectable({ providedIn: 'root' })
export class ProfileApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/me`;

  get(): Observable<MyProfile> {
    return this.http.get<MyProfile>(this.baseUrl);
  }

  update(request: UpdateMyProfileRequest): Observable<MyProfile> {
    return this.http.patch<MyProfile>(this.baseUrl, request);
  }

  /** Reenvía el código que confirma el correo. */
  resendVerification(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/resend-verification`, null);
  }

  /** Los 6 dígitos que llegaron al correo nuevo: lo confirman. */
  verifyEmail(code: string): Observable<MyProfile> {
    return this.http.post<MyProfile>(`${this.baseUrl}/verify-email`, { code });
  }

  /** Pide eliminar la cuenta; con correo, la baja espera al enlace. */
  requestDeletion(request: DeletionRequest): Observable<DeletionRequestResult> {
    return this.http.post<DeletionRequestResult>(
      `${this.baseUrl}/delete-account`,
      request,
    );
  }
}
