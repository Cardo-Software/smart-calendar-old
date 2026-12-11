import { Injectable, inject } from '@angular/core';
import { type Observable, debounceTime, filter, map, share } from 'rxjs';

import { PublicBusinessApi } from '../../api/public-business.api';
import type { BusinessChangeTopic } from '../../api/public-business.types';
import { BusinessContextService } from './business-context.service';
import { SessionService } from './session.service';

/**
 * Un guardado suele traer otro detrás (el horario y luego los servicios del
 * mismo recurso): se espera a que pase la ráfaga y se refresca una vez.
 */
const BURST_MS = 400;

/**
 * Avisa a las pantallas de que el negocio cambió algo que ellas enseñan, para
 * que se refresquen sin que nadie tenga que salir y volver.
 *
 * Lo escuchan las dos caras: el cliente, del negocio que está mirando, y el
 * panel, del suyo —una cita que el cliente confirma desde el correo aparece
 * confirmada en la agenda en el acto—.
 *
 * Todas las pantallas de un mismo negocio comparten una sola conexión con el
 * servidor: se abre con la primera que escucha y se cierra cuando se va la
 * última.
 */
@Injectable({ providedIn: 'root' })
export class LiveUpdatesService {
  private readonly publicApi = inject(PublicBusinessApi);
  private readonly businessContext = inject(BusinessContextService);
  private readonly session = inject(SessionService);

  private readonly connections = new Map<
    string,
    Observable<BusinessChangeTopic>
  >();

  /**
   * Para las pantallas del cliente: emite, una vez por ráfaga, cuando cambia
   * alguno de `topics` en el negocio que se está mirando.
   */
  changes(...topics: BusinessChangeTopic[]): Observable<void> {
    return this.watch(this.businessContext.slug(), topics);
  }

  /** Para el panel: lo mismo, pero del negocio de la sesión. */
  panelChanges(...topics: BusinessChangeTopic[]): Observable<void> {
    return this.watch(this.session.business()?.slug ?? '', topics);
  }

  private watch(
    slug: string,
    topics: BusinessChangeTopic[],
  ): Observable<void> {
    return this.connect(slug).pipe(
      filter((topic) => topics.includes(topic)),
      debounceTime(BURST_MS),
      map(() => undefined),
    );
  }

  /**
   * La conexión de `slug`. Se guarda sin abrir: `share` la abre con el primer
   * suscriptor y la cierra con el último, y la vuelve a abrir si alguien
   * escucha otra vez.
   */
  private connect(slug: string): Observable<BusinessChangeTopic> {
    let connection = this.connections.get(slug);

    if (!connection) {
      connection = this.publicApi.changes(slug).pipe(share());
      this.connections.set(slug, connection);
    }

    return connection;
  }
}
