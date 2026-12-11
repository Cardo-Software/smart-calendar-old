import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { PortfolioItem, ScheduleEntry } from './public-business.types';
import type {
  CreateResourceRequest,
  ReplacePortfolioRequest,
  ReplaceResourceServicesRequest,
  ReplaceScheduleRequest,
  Resource,
  ResourceDetail,
  UpdateResourceRequest,
} from './resources.types';

/**
 * Los recursos del negocio de quien ha entrado: quien atiende, la mesa o la
 * sala. El escaparate tiene su propia lectura pública; esto es el panel.
 */
@Injectable({ providedIn: 'root' })
export class ResourcesApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/resources`;

  list(): Observable<Resource[]> {
    return this.http.get<Resource[]>(this.baseUrl);
  }

  /** La ficha con su horario y sus servicios. */
  get(resourceId: string): Observable<ResourceDetail> {
    return this.http.get<ResourceDetail>(
      `${this.baseUrl}/${encodeURIComponent(resourceId)}`,
    );
  }

  create(request: CreateResourceRequest): Observable<Resource> {
    return this.http.post<Resource>(this.baseUrl, request);
  }

  update(
    resourceId: string,
    request: UpdateResourceRequest,
  ): Observable<Resource> {
    return this.http.patch<Resource>(
      `${this.baseUrl}/${encodeURIComponent(resourceId)}`,
      request,
    );
  }

  /** Baja lógica: el backend nunca borra un recurso con reservas detrás. */
  archive(resourceId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/${encodeURIComponent(resourceId)}`,
    );
  }

  replaceSchedule(
    resourceId: string,
    request: ReplaceScheduleRequest,
  ): Observable<ScheduleEntry[]> {
    return this.http.patch<ScheduleEntry[]>(
      `${this.baseUrl}/${encodeURIComponent(resourceId)}/schedule`,
      request,
    );
  }

  replaceServices(
    resourceId: string,
    request: ReplaceResourceServicesRequest,
  ): Observable<string[]> {
    return this.http.patch<string[]>(
      `${this.baseUrl}/${encodeURIComponent(resourceId)}/services`,
      request,
    );
  }

  portfolio(resourceId: string): Observable<PortfolioItem[]> {
    return this.http.get<PortfolioItem[]>(
      `${this.baseUrl}/${encodeURIComponent(resourceId)}/portfolio`,
    );
  }

  replacePortfolio(
    resourceId: string,
    request: ReplacePortfolioRequest,
  ): Observable<PortfolioItem[]> {
    return this.http.patch<PortfolioItem[]>(
      `${this.baseUrl}/${encodeURIComponent(resourceId)}/portfolio`,
      request,
    );
  }
}
