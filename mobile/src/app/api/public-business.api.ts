import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { NEVER, Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Availability, AvailabilityQuery } from './availability.types';
import type {
  PublicFloorPlan,
  PublicFloorPlanQuery,
} from './floor-plans.types';
import {
  BUSINESS_CHANGE_TOPICS,
  type BusinessChangeTopic,
  type NextAvailableSlot,
  type PortfolioItem,
  type PublicBusiness,
} from './public-business.types';

/**
 * El escaparate de un negocio, el de `/n/:slug`.
 *
 * Todo aquí es público: un visitante mira el local, quién atiende y qué
 * horas quedan libres sin haber entrado. La cuenta sólo hace falta para
 * confirmar la reserva.
 */
@Injectable({ providedIn: 'root' })
export class PublicBusinessApi {
  private readonly http = inject(HttpClient);

  private baseUrl(slug: string): string {
    return `${environment.apiUrl}/public/${slug}`;
  }

  /** La ficha, los recursos y el catálogo, de una vez. */
  get(slug: string): Observable<PublicBusiness> {
    return this.http.get<PublicBusiness>(this.baseUrl(slug));
  }

  /**
   * Restaurante con plano: las horas en las que queda alguna mesa libre para
   * el grupo. Todavía no hay mesa, así que `resourceId` viene vacío.
   */
  tableSlots(
    slug: string,
    query: Required<AvailabilityQuery>,
  ): Observable<Omit<Availability, 'resourceId'>> {
    const params = new HttpParams()
      .set('date', query.date)
      .set('serviceId', query.serviceId)
      .set('partySize', query.partySize);

    return this.http.get<Omit<Availability, 'resourceId'>>(
      `${this.baseUrl(slug)}/table-slots`,
      { params },
    );
  }

  /** El plano a esa hora, con lo libre y lo ocupado de cada mesa. */
  floorPlan(
    slug: string,
    query: PublicFloorPlanQuery,
  ): Observable<PublicFloorPlan> {
    const params = new HttpParams()
      .set('date', query.date)
      .set('time', query.time)
      .set('serviceId', query.serviceId)
      .set('partySize', query.partySize);

    return this.http.get<PublicFloorPlan>(`${this.baseUrl(slug)}/floor-plan`, {
      params,
    });
  }

  portfolio(slug: string, resourceId: string): Observable<PortfolioItem[]> {
    return this.http.get<PortfolioItem[]>(
      `${this.baseUrl(slug)}/resources/${resourceId}/portfolio`,
    );
  }

  /** null cuando el recurso no tiene ningún hueco por delante. */
  nextAvailable(
    slug: string,
    resourceId: string,
    serviceId?: string,
  ): Observable<NextAvailableSlot | null> {
    const params = serviceId
      ? new HttpParams().set('serviceId', serviceId)
      : undefined;

    return this.http.get<NextAvailableSlot | null>(
      `${this.baseUrl(slug)}/resources/${resourceId}/next-available`,
      { params },
    );
  }

  /**
   * Lo que cambia en el negocio mientras se mira, por Server-Sent Events: una
   * conexión que se queda abierta y por la que el servidor avisa de cada
   * cambio. Sólo dice qué cambió; los datos se vuelven a pedir aparte.
   *
   * `EventSource` reconecta solo si la conexión se cae (sin cobertura, la app
   * en segundo plano, la API reiniciándose). Lo que cambió mientras tanto no
   * llegó, así que al volver se da todo por cambiado.
   */
  changes(slug: string): Observable<BusinessChangeTopic> {
    // Sin EventSource (jsdom en las pruebas, algún navegador muy viejo) la
    // pantalla funciona igual, sólo que no se refresca sola.
    if (typeof EventSource === 'undefined') {
      return NEVER;
    }

    return new Observable<BusinessChangeTopic>((subscriber) => {
      const source = new EventSource(`${this.baseUrl(slug)}/events`);
      let hasOpened = false;

      source.addEventListener('open', () => {
        if (hasOpened) {
          BUSINESS_CHANGE_TOPICS.forEach((topic) => subscriber.next(topic));
        }

        hasOpened = true;
      });

      source.addEventListener('change', (event) => {
        const { topic } = JSON.parse((event as MessageEvent<string>).data) as {
          topic: BusinessChangeTopic;
        };

        subscriber.next(topic);
      });

      // Un `error` con datos lo manda el servidor (el negocio no existe): eso
      // no se arregla reconectando. El de sin datos es la conexión caída, y de
      // ése se encarga EventSource.
      source.addEventListener('error', (event) => {
        if (event instanceof MessageEvent) {
          source.close();
          subscriber.complete();
        }
      });

      return () => source.close();
    });
  }
}
