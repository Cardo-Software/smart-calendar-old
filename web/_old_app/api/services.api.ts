import type { Observable } from 'rxjs';

export interface ServiceView {
  id: string;
  barberId: string;
  name: string;
  durationMinutes: number;
}

export interface CreateServiceRequest {
  name: string;
  durationMinutes: number;
}

export interface UpdateServiceRequest {
  name?: string;
  durationMinutes?: number;
}

export abstract class ServicesApi {
  abstract listByBarber(barberId: string): Observable<ServiceView[]>;
  abstract create(
    barberId: string,
    request: CreateServiceRequest,
  ): Observable<ServiceView>;
  abstract update(
    serviceId: string,
    request: UpdateServiceRequest,
  ): Observable<ServiceView>;
  /** Baja lógica: el backend nunca borra un servicio con citas históricas. */
  abstract archive(serviceId: string): Observable<void>;
}
