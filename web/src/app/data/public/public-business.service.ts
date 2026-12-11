import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { clean } from '../../common/envelope';
import type { Availability, NextAvailableSlot } from '../../core/domain/bookings/bookings.models';
import type { PublicBusiness } from '../../core/domain/business/business.models';
import type { PublicFloorPlan } from '../../core/domain/resources/floor-plans.models';
import type { PortfolioItem } from '../../core/domain/resources/resources.models';
import { silentErrorContext } from '../../core/infrastructure/http-context.tokens';

/** Página pública de un negocio: todo @Public() en el backend. */
@Injectable({ providedIn: 'root' })
export class PublicBusinessService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/public`;

  /** GET /public/:slug. `silent`: el refresco de un aviso en vivo. */
  get(slug: string, silent = false): Observable<PublicBusiness> {
    return this.http.get<PublicBusiness>(`${this.base}/${slug}`, {
      context: silent ? silentErrorContext() : undefined,
    });
  }

  /** GET /public/:slug/resources/:id/portfolio */
  portfolio(slug: string, resourceId: string): Observable<PortfolioItem[]> {
    return this.http.get<PortfolioItem[]>(`${this.base}/${slug}/resources/${resourceId}/portfolio`);
  }

  /** GET /public/:slug/resources/:id/availability */
  availability(
    slug: string,
    resourceId: string,
    query: { date: string; serviceId: string; partySize?: number },
  ): Observable<Availability> {
    return this.http.get<Availability>(
      `${this.base}/${slug}/resources/${resourceId}/availability`,
      { params: new HttpParams({ fromObject: clean(query) }) },
    );
  }

  /**
   * GET /public/:slug/table-slots — restaurante con plano: horas en las que
   * hay alguna mesa libre para el grupo. `resourceId` viene vacío.
   */
  tableSlots(
    slug: string,
    query: { date: string; serviceId: string; partySize: number },
  ): Observable<Omit<Availability, 'resourceId'>> {
    return this.http.get<Omit<Availability, 'resourceId'>>(`${this.base}/${slug}/table-slots`, {
      params: new HttpParams({ fromObject: clean(query) }),
    });
  }

  /** GET /public/:slug/floor-plan — el plano a esa hora, con el estado de cada mesa. */
  floorPlan(
    slug: string,
    query: { date: string; time: string; serviceId: string; partySize: number },
  ): Observable<PublicFloorPlan> {
    return this.http.get<PublicFloorPlan>(`${this.base}/${slug}/floor-plan`, {
      params: new HttpParams({ fromObject: clean(query) }),
    });
  }

  /** GET /public/:slug/resources/:id/next-available — best-effort, sin toast. */
  nextAvailable(slug: string, resourceId: string): Observable<NextAvailableSlot | null> {
    return this.http.get<NextAvailableSlot | null>(
      `${this.base}/${slug}/resources/${resourceId}/next-available`,
      { context: silentErrorContext() },
    );
  }
}
