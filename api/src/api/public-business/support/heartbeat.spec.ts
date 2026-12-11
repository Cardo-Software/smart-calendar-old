import { Subject } from 'rxjs';

import { withHeartbeat } from './heartbeat';

describe('withHeartbeat', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('intercala el latido entre los mensajes', () => {
    const source = new Subject<string>();
    const seen: string[] = [];

    withHeartbeat(source, 1000, 'ping').subscribe((value) => seen.push(value));
    jest.advanceTimersByTime(1000);
    source.next('cambio');
    jest.advanceTimersByTime(1000);

    expect(seen).toEqual(['ping', 'cambio', 'ping']);
  });

  it('deja de latir cuando la fuente termina', () => {
    const source = new Subject<string>();
    const seen: string[] = [];
    let completed = false;

    withHeartbeat(source, 1000, 'ping').subscribe({
      next: (value) => seen.push(value),
      complete: () => (completed = true),
    });
    source.complete();
    jest.advanceTimersByTime(5000);

    expect(completed).toBe(true);
    expect(seen).toEqual([]);
  });
});
