import { Observable } from 'rxjs';

/**
 * Intercala `ping` cada `ms` mientras `source` siga vivo, y termina con él.
 *
 * Una conexión que pasa minutos sin decir nada la cortan los proxies y las
 * redes móviles; el latido la mantiene abierta. No sirve un `interval` suelto
 * mezclado con `merge`: no termina nunca, y la conexión seguiría abierta
 * cuando la API se apaga.
 */
export function withHeartbeat<T, P>(
  source: Observable<T>,
  ms: number,
  ping: P,
): Observable<T | P> {
  return new Observable<T | P>((subscriber) => {
    const timer = setInterval(() => subscriber.next(ping), ms);
    const subscription = source.subscribe(subscriber);

    return () => {
      clearInterval(timer);
      subscription.unsubscribe();
    };
  });
}
