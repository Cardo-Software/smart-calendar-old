import { TestBed } from '@angular/core/testing';

import { BusinessChangesService } from './business-changes.service';

/** Un EventSource de mentira: las pruebas disparan los eventos a mano. */
class FakeEventSource {
  static opened: FakeEventSource[] = [];

  closed = false;
  private readonly listeners = new Map<string, ((event: Event) => void)[]>();

  constructor(readonly url: string) {
    FakeEventSource.opened.push(this);
  }

  addEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  close(): void {
    this.closed = true;
  }

  emit(type: string, event: Event = new Event(type)): void {
    this.listeners.get(type)?.forEach((listener) => listener(event));
  }

  change(topic: string): void {
    this.emit('change', new MessageEvent('change', { data: JSON.stringify({ topic }) }));
  }
}

describe('BusinessChangesService', () => {
  let service: BusinessChangesService;

  beforeEach(() => {
    vi.useFakeTimers();
    FakeEventSource.opened = [];
    vi.stubGlobal('EventSource', FakeEventSource);
    service = TestBed.inject(BusinessChangesService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('avisa del tema que escucha, una vez por ráfaga', () => {
    const heard = vi.fn();
    service.changes('estetica-luz', 'bookings').subscribe(heard);
    const [source] = FakeEventSource.opened;

    expect(source.url).toContain('/public/estetica-luz/events');

    source.change('services');
    source.change('bookings');
    source.change('bookings');
    vi.advanceTimersByTime(400);

    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('las pantallas de un mismo negocio comparten una sola conexión', () => {
    const agenda = service.changes('estetica-luz', 'bookings').subscribe();
    const home = service.changes('estetica-luz', 'resources').subscribe();

    expect(FakeEventSource.opened).toHaveLength(1);

    agenda.unsubscribe();
    expect(FakeEventSource.opened[0].closed).toBe(false);

    home.unsubscribe();
    expect(FakeEventSource.opened[0].closed).toBe(true);
  });

  it('tras reconectar da todo por cambiado: no sabe qué se perdió', () => {
    const heard = vi.fn();
    service.changes('estetica-luz', 'profile').subscribe(heard);
    const [source] = FakeEventSource.opened;

    source.emit('open');
    vi.advanceTimersByTime(400);
    expect(heard).not.toHaveBeenCalled();

    source.emit('open');
    vi.advanceTimersByTime(400);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('sin negocio no abre nada', () => {
    service.changes('', 'bookings').subscribe();

    expect(FakeEventSource.opened).toHaveLength(0);
  });
});
