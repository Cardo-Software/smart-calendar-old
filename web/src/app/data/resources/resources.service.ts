import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  CreateResourcePayload,
  PortfolioItem,
  Resource,
  ResourceDetail,
  ScheduleEntry,
  UpdateResourcePayload,
} from '../../core/domain/resources/resources.models';
import { localErrorContext } from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class ResourcesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/resources`;

  list(): Observable<Resource[]> {
    return this.http.get<Resource[]>(this.base);
  }

  get(resourceId: string): Observable<ResourceDetail> {
    return this.http.get<ResourceDetail>(`${this.base}/${encodeURIComponent(resourceId)}`);
  }

  create(payload: CreateResourcePayload): Observable<Resource> {
    return this.http.post<Resource>(this.base, payload, { context: localErrorContext() });
  }

  update(resourceId: string, payload: UpdateResourcePayload): Observable<Resource> {
    return this.http.patch<Resource>(`${this.base}/${encodeURIComponent(resourceId)}`, payload, {
      context: localErrorContext(),
    });
  }

  archive(resourceId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${encodeURIComponent(resourceId)}`, {
      context: localErrorContext(),
    });
  }

  replaceSchedule(resourceId: string, entries: ScheduleEntry[]): Observable<ScheduleEntry[]> {
    return this.http.patch<ScheduleEntry[]>(
      `${this.base}/${encodeURIComponent(resourceId)}/schedule`,
      { entries },
      { context: localErrorContext() },
    );
  }

  replaceServices(resourceId: string, serviceIds: string[]): Observable<string[]> {
    return this.http.patch<string[]>(
      `${this.base}/${encodeURIComponent(resourceId)}/services`,
      { serviceIds },
      { context: localErrorContext() },
    );
  }

  portfolio(resourceId: string): Observable<PortfolioItem[]> {
    return this.http.get<PortfolioItem[]>(
      `${this.base}/${encodeURIComponent(resourceId)}/portfolio`,
    );
  }

  replacePortfolio(
    resourceId: string,
    items: { beforePhoto: string; afterPhoto: string }[],
  ): Observable<PortfolioItem[]> {
    return this.http.patch<PortfolioItem[]>(
      `${this.base}/${encodeURIComponent(resourceId)}/portfolio`,
      { items },
      { context: localErrorContext() },
    );
  }
}
