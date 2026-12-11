import { Injectable } from '@angular/core';
import { NEVER, Observable, debounceTime, filter, map, share } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  BUSINESS_CHANGE_TOPICS,
  type BusinessChangeTopic,
} from '../../core/domain/business/business.models';

/**
 * Un guardado suele traer otro detrás (el horario y luego los servicios del
 * mismo recurso): se espera a que pase la ráfaga y se refresca una vez.
 */
const BURST_MS = 400;

/**
 * Avisa a las pantallas de que un negocio cambió algo que ellas enseñan, para
 * que se refresquen sin que nadie tenga que recargar. Lo escuchan las dos
 * caras: la página pública, del negocio que se mira, y el panel, del suyo
 * —una cita que el cliente confirma desde el correo aparece confirmada en la
 * agenda en el acto—. Es el mismo canal que usa la app del teléfono.
 *
 * Las pantallas de un mismo negocio comparten una sola conexión: se abre con
 * la primera que escucha y se cierra cuando se va la última.
 */
@Injectable({ providedIn: 'root' })
export class BusinessChangesService {
  private readonly connections = new Map<string, Observable<BusinessChangeTopic>>();

  /** Emite, una vez por ráfaga, cuando cambia alguno de `topics` en `slug`. */
  changes(slug: string, ...topics: BusinessChangeTopic[]): Observable<void> {
    if (!slug) {
      return NEVER;
    }

    return this.connect(slug).pipe(
      filter((topic) => topics.includes(topic)),
      debounceTime(BURST_MS),
      map(() => undefined),
    );
  }

  /**
   * La conexión de `slug`. Se guarda sin abrir: `share` la abre con el primer
   * suscriptor y la cierra con el último.
   */
  private connect(slug: string): Observable<BusinessChangeTopic> {
    let connection = this.connections.get(slug);

    if (!connection) {
      connection = this.open(slug).pipe(share());
      this.connections.set(slug, connection);
    }

    return connection;
  }

  /** GET /public/:slug/events — Server-Sent Events, fuera de HttpClient. */
  private open(slug: string): Observable<BusinessChangeTopic> {
    // Sin EventSource (las pruebas, algún navegador muy viejo) la página
    // funciona igual, sólo que no se refresca sola.
    if (typeof EventSource === 'undefined') {
      return NEVER;
    }

    return new Observable<BusinessChangeTopic>((subscriber) => {
      const source = new EventSource(`${environment.apiBaseUrl}/public/${slug}/events`);
      let hasOpened = false;

      // Tras reconectar no se sabe qué se perdió mientras tanto: todo cambió.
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
