import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Observable, Subject, filter, map, takeUntil } from 'rxjs';

/**
 * Qué parte del escaparate cambió. El cliente vuelve a pedir sólo lo que
 * enseña: la ficha, quién atiende, el catálogo o las horas y sus citas.
 */
export type BusinessChangeTopic =
  'profile' | 'resources' | 'services' | 'bookings';

interface BusinessChange {
  readonly businessId: string;
  readonly topic: BusinessChangeTopic;
}

/**
 * Avisa de que algo cambió en un negocio a quien lo está mirando (la ruta
 * `GET /public/:slug/events`). No manda datos, sólo el tema: el cliente los
 * vuelve a pedir por las rutas de siempre, que ya saben de permisos.
 *
 * Vive en memoria: con varias instancias de la API detrás de un balanceador,
 * cada una sólo avisaría a sus propias conexiones, y haría falta un Redis
 * pub/sub en medio.
 */
@Injectable()
export class BusinessChangesService implements OnModuleDestroy {
  private readonly changes = new Subject<BusinessChange>();
  private readonly closing = new Subject<void>();

  /** Emite una vez, cuando la API empieza a apagarse. */
  readonly closing$ = this.closing.asObservable();

  publish(businessId: string, topic: BusinessChangeTopic): void {
    this.changes.next({ businessId, topic });
  }

  /**
   * Los cambios de un negocio. Termina al apagar la API: una conexión abierta
   * no debe impedir que el proceso se cierre (ni que `--watch` lo reinicie).
   */
  of(businessId: string): Observable<BusinessChangeTopic> {
    return this.changes.pipe(
      filter((change) => change.businessId === businessId),
      map((change) => change.topic),
      takeUntil(this.closing),
    );
  }

  onModuleDestroy(): void {
    this.closing.next();
    this.closing.complete();
    this.changes.complete();
  }
}
