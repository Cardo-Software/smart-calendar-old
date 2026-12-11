import type { Observable } from 'rxjs';

import type {
  CreateServiceRequest,
  ServiceView,
  UpdateServiceRequest,
} from '../../api/services.api';

export abstract class ServicesRepository {
  abstract listByBarber(barberId: string): Observable<ServiceView[]>;
  abstract create(
    barberId: string,
    request: CreateServiceRequest,
  ): Observable<ServiceView>;
  abstract update(
    serviceId: string,
    request: UpdateServiceRequest,
  ): Observable<ServiceView>;
  abstract archive(serviceId: string): Observable<void>;
}
