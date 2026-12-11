import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Platform } from '@ionic/angular/standalone';

import { environment } from '../../../environments/environment';
import { PendingBookingService } from '../../core/booking/pending-booking.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { SessionService } from '../../core/services/session.service';
import { BookingPage } from './booking.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('BookingPage', () => {
  let component: BookingPage;
  let fixture: ComponentFixture<BookingPage>;
  let http: HttpTestingController;
  let router: Router;
  let pendingBooking: PendingBookingService;

  /**
   * La sesión, en una señal que cada prueba mueve: casi todas reservan con
   * sesión iniciada y sólo las del visitante la apagan. El servicio real la
   * lee del almacenamiento al construirse, y eso obligaría a rehacer el
   * TestBed entero para cambiarla a mitad de prueba.
   */
  const isAuthenticated = signal(true);
  const sessionStub = {
    isAuthenticated,
    isBusiness: signal(false),
    // Un cliente de ESTE negocio: el de otro local reservaría como visitante.
    business: signal({ slug: SLUG }),
    homeUrl: signal(`/n/${SLUG}/tabs`),
  } as unknown as SessionService;

  const barber = {
    id: 'b1',
    name: 'Ana López',
    kind: 'STAFF' as const,
    description: 'Degradados',
    photo: null,
    capacity: null,
    zone: null,
    serviceIds: ['s1'],
  };
  const service = {
    id: 's1',
    name: 'Corte clásico',
    durationMinutes: 30,
    price: 150,
  };
  const slot = { startTime: '10:00', endTime: '10:30' };

  /** El escaparate: una sola llamada trae el local, quién atiende y el catálogo. */
  function shopWindow(resources = [barber], services = [service]) {
    return {
      id: 'n1',
      slug: SLUG,
      name: 'Estética Luz',
      type: 'SALON',
      timezone: 'America/Mexico_City',
      address: null,
      phone: null,
      photo: null,
      headline: null,
      description: null,
      googleReviewUrl: null,
      resources,
      services,
    };
  }

  function flushShopWindow(resources = [barber], services = [service]): void {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(shopWindow(resources, services));
  }

  /** La consulta de horas libres, que dispara cada cambio de día. */
  function flushAvailability(slots = [slot]): void {
    http
      .expectOne(
        (request) =>
          request.url === `${environment.apiUrl}/public/${SLUG}/resources/b1/availability`,
      )
      .flush({
        date: component.date(),
        resourceId: 'b1',
        serviceId: 's1',
        durationMinutes: 30,
        slots,
      });
  }

  /**
   * Recorre servicio (y barbero, que como es el único que lo ofrece se elige
   * solo) hasta dejar la página en el paso de horario.
   */
  function advanceToSchedule(): void {
    component.ionViewWillEnter();
    flushShopWindow();

    component.chooseService(service);

    component.continue();
    flushAvailability();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SessionService, useValue: sessionStub },
      ],
    }).compileComponents();

    isAuthenticated.set(true);
    localStorage.clear();

    TestBed.inject(BusinessContextService).enter(SLUG);

    fixture = TestBed.createComponent(BookingPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    pendingBooking = TestBed.inject(PendingBookingService);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    // Sin pintar todavía: el efecto de entrada arranca la carga en el primer
    // ciclo, y las pruebas que llegan con un barbero en la URL necesitan
    // ponerlo antes de que eso ocurra, como haría el router de verdad.
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  /** Las dos peticiones con las que se rehace una reserva a medias. */
  function flushResume(slots = [slot], services = [service]): void {
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(shopWindow([barber], services));
    http
      .expectOne(
        (request) =>
          request.url === `${environment.apiUrl}/public/${SLUG}/resources/b1/availability`,
      )
      .flush({
        date: component.today,
        resourceId: 'b1',
        serviceId: 's1',
        durationMinutes: 30,
        slots,
      });
  }

  it('se crea y pide el escaparate sin que nadie entre a la pestaña', () => {
    // Fuera de las pestañas Ionic no llama a ionViewWillEnter, así que la
    // carga tiene que salir del efecto de entrada, en el primer ciclo.
    fixture.detectChanges();
    flushShopWindow();

    expect(component).toBeTruthy();
    expect(component.services()).toEqual([service]);
  });

  it('pide el escaparate al abrir la pestaña y empieza por el servicio', () => {
    component.ionViewWillEnter();

    flushShopWindow();

    expect(component.services()).toEqual([service]);
    expect(component.step()).toBe('servicio');
    expect(component.title()).toBe('Elige servicio');
  });

  it('un negocio recién creado, sin nadie dado de alta, habla con su giro', () => {
    fixture.detectChanges();
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush({ ...shopWindow([], []), type: 'SPA' });
    fixture.detectChanges();

    expect(component.step()).toBe('servicio');
    expect(fixture.nativeElement.textContent).toContain(
      'Todavía no hay terapeutas disponibles para reservar.',
    );
    expect(fixture.nativeElement.textContent).not.toContain('barbero');
  });

  it('no ofrece un servicio que nadie da', () => {
    const otro = { id: 's2', name: 'Barba', durationMinutes: 20, price: 80 };

    component.ionViewWillEnter();
    flushShopWindow([barber], [service, otro]);

    // El catálogo tiene dos, pero nadie declara el segundo.
    expect(component.services()).toEqual([service]);
  });

  it('elegir servicio no avanza: se queda marcado hasta pulsar Continuar', () => {
    const beard = { id: 's2', name: 'Barba', durationMinutes: 20, price: 80 };

    component.ionViewWillEnter();
    flushShopWindow([{ ...barber, serviceIds: ['s1', 's2'] }], [service, beard]);
    expect(component.canContinue()).toBe(false);

    component.chooseService(beard);

    expect(component.step()).toBe('servicio');
    expect(component.service()?.id).toBe('s2');
    expect(component.canContinue()).toBe(true);
  });

  it('elegir con quién no avanza: Continuar lleva al horario', () => {
    const otherBarber = { ...barber, id: 'b2', name: 'Luis' };

    component.ionViewWillEnter();
    flushShopWindow([barber, { ...otherBarber, serviceIds: ['s1'] }]);
    component.chooseService(service);
    component.continue();
    expect(component.step()).toBe('barbero');

    component.chooseBarber(barber);
    expect(component.step()).toBe('barbero');

    component.continue();
    flushAvailability();
    expect(component.step()).toBe('horario');
  });

  it('con varias personas para el servicio pregunta con quién, y la flecha vuelve al servicio', () => {
    const otherBarber = { ...barber, id: 'b2', name: 'Luis' };
    const beard = { id: 's2', name: 'Barba', durationMinutes: 20, price: 80 };

    component.ionViewWillEnter();
    flushShopWindow(
      [
        { ...barber, serviceIds: ['s1', 's2'] },
        { ...otherBarber, serviceIds: ['s2'] },
      ],
      [service, beard],
    );

    component.chooseService(beard);

    component.continue();

    // Sólo quien da barba, y los dos la dan.
    expect(component.step()).toBe('barbero');
    expect(component.barbers().map((item) => item.id)).toEqual(['b1', 'b2']);
    expect(component.title()).toBe('Elige estilista');

    component.back();
    expect(component.step()).toBe('servicio');
  });

  it('si sólo una persona da el servicio, la elige sola y la flecha vuelve al servicio', () => {
    const otherBarber = { ...barber, id: 'b2', name: 'Luis', serviceIds: ['s2'] };
    const beard = { id: 's2', name: 'Barba', durationMinutes: 20, price: 80 };

    component.ionViewWillEnter();
    flushShopWindow([barber, otherBarber], [service, beard]);

    component.chooseService(service);

    component.continue();
    flushAvailability();

    expect(component.step()).toBe('horario');
    expect(component.barber()?.id).toBe('b1');

    component.back();
    expect(component.step()).toBe('servicio');
  });

  it('pide las horas libres con el día y el servicio elegidos', () => {
    advanceToSchedule();

    expect(component.step()).toBe('horario');
    expect(component.slots()).toEqual([slot]);
  });

  it('enseña el costo del servicio elegido, ya formateado', () => {
    advanceToSchedule();

    expect(component.servicePrice()).toContain('150.00');
  });

  it('sin precio no hay costo que enseñar en el resumen', () => {
    component.ionViewWillEnter();
    flushShopWindow();

    component.chooseService({ ...service, price: null });

    component.continue();
    flushAvailability();

    expect(component.servicePrice()).toBeNull();
  });

  it('entrando desde la ficha de un barbero no pregunta por él', () => {
    fixture.componentRef.setInput('barberId', 'b1');
    fixture.detectChanges();

    flushShopWindow();
    flushAvailability();

    // Un solo servicio: no hay nada que elegir, así que se salta ese paso.
    expect(component.step()).toBe('horario');
    expect(component.barber()?.id).toBe('b1');
  });

  it('con varios servicios se para a elegir, pero nunca en la lista', () => {
    const otherService = { ...service, id: 's2', name: 'Barba' };

    fixture.componentRef.setInput('barberId', 'b1');
    fixture.detectChanges();

    flushShopWindow(
      [{ ...barber, serviceIds: ['s1', 's2'] }],
      [service, otherService],
    );

    expect(component.step()).toBe('servicio');
    expect(component.services()).toHaveLength(2);
  });

  it('empezar de nuevo suelta lo elegido y vuelve al servicio', () => {
    const beard = { id: 's2', name: 'Barba', durationMinutes: 20, price: 80 };

    component.ionViewWillEnter();
    flushShopWindow([{ ...barber, serviceIds: ['s1', 's2'] }], [service, beard]);
    expect(component.hasChoices()).toBe(false);

    component.chooseService(service);

    component.continue();
    flushAvailability();
    component.chooseSlot(slot);
    expect(component.hasChoices()).toBe(true);

    component.restart();

    expect(component.step()).toBe('servicio');
    expect(component.service()).toBeNull();
    expect(component.slot()).toBeNull();
    expect(component.hasChoices()).toBe(false);
  });

  it('empezar de nuevo conserva el barbero de la ficha desde la que se entró', () => {
    fixture.componentRef.setInput('barberId', 'b1');
    fixture.detectChanges();
    flushShopWindow();
    flushAvailability();
    component.chooseSlot(slot);

    component.restart();
    flushAvailability();

    // Un solo servicio: como al entrar, vuelve directo al horario.
    expect(component.step()).toBe('horario');
    expect(component.barber()?.id).toBe('b1');
    expect(component.slot()).toBeNull();
  });

  it('elegir hora no avanza: Continuar lleva al resumen y la flecha vuelve al horario', () => {
    advanceToSchedule();
    expect(component.canContinue()).toBe(false);

    component.chooseSlot(slot);
    expect(component.step()).toBe('horario');
    expect(component.canContinue()).toBe(true);

    component.continue();
    expect(component.step()).toBe('resumen');

    component.back();
    expect(component.step()).toBe('horario');
  });

  it('crea la cita sin mandar clientId: el backend sabe quién reserva', () => {
    advanceToSchedule();
    component.chooseSlot(slot);

    component.confirm();

    const request = http.expectOne(`${environment.apiUrl}/me/bookings`);
    expect(request.request.body).toEqual({
      resourceId: 'b1',
      serviceId: 's1',
      date: component.date(),
      startTime: '10:00',
    });

    request.flush({
      id: 'a1',
      status: 'PENDING',
      date: component.date(),
      startTime: '10:00',
      endTime: '10:30',
      partySize: null,
      notes: null,
      client: {
        id: 'c1',
        name: 'Cliente',
        phone: '600600600',
        email: null,
      },
      resource: { id: 'b1', name: 'Ana López', kind: 'STAFF' },
      service: {
        id: 's1',
        name: 'Corte clásico',
        durationMinutes: 30,
        price: 150,
      },
      reminderSentAt: null,
    });

    expect(component.confirmed()?.id).toBe('a1');
  });

  it('vuelve al horario si la hora se ocupó mientras confirmaba', () => {
    advanceToSchedule();
    component.chooseSlot(slot);

    component.confirm();
    http.expectOne(`${environment.apiUrl}/me/bookings`).flush(
      {
        type: 'CONFLICT',
        action: 'RETRY',
        code: 'APPOINTMENT_OVERLAP',
        message: 'Ese horario acaba de ocuparse. Elige otro.',
        parameters: {},
      },
      { status: 409, statusText: 'Conflict' },
    );

    // Sin interceptores el error llega crudo, así que sólo se comprueba que
    // la página devuelve al usuario a elegir hora y recarga la rejilla.
    expect(component.step()).toBe('horario');
    expect(component.slot()).toBeNull();
    http
      .expectOne(
        (request) =>
          request.url ===
          `${environment.apiUrl}/public/${SLUG}/resources/b1/availability`,
      )
      .flush({
        date: component.date(),
        resourceId: 'b1',
        serviceId: 's1',
        durationMinutes: 30,
        slots: [],
      });
  });
  // --- El visitante -------------------------------------------------------

  it('sin sesión guarda lo elegido y pide cuenta en vez de crear la cita', () => {
    advanceToSchedule();
    component.chooseSlot(slot);
    isAuthenticated.set(false);

    component.confirm();

    // Ni una petición a /appointments: no hay a nombre de quién reservar.
    expect(component.authPromptOpen()).toBe(true);
    expect(component.confirmed()).toBeNull();
    expect(pendingBooking.takeAndClear(SLUG)).toEqual({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: component.date(),
      startTime: '10:00',
    });
  });

  it('cierra la hoja antes de mandar a registrarse', () => {
    advanceToSchedule();
    component.chooseSlot(slot);
    isAuthenticated.set(false);
    component.confirm();

    component.goToRegister();

    expect(component.authPromptOpen()).toBe(false);
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    component.onAuthPromptDismissed();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/registro`);
  });

  // --- La vista de cliente del panel ---------------------------------------

  /** El dueño, mirando su negocio desde el panel: para esta página, sin cuenta. */
  function enterClientPreview(): void {
    TestBed.inject(BusinessContextService).enterPreview(SLUG);
    isAuthenticated.set(false);
  }

  it('en la vista de cliente enseña la hoja de la cuenta sin guardar nada', () => {
    enterClientPreview();
    advanceToSchedule();
    component.chooseSlot(slot);

    component.confirm();

    expect(component.authPromptOpen()).toBe(true);
    expect(pendingBooking.has()).toBe(false);
  });

  it('en la vista de cliente, crear cuenta entra como el cliente de ejemplo y vuelve al resumen', () => {
    enterClientPreview();
    advanceToSchedule();
    component.chooseSlot(slot);
    component.confirm();

    component.goToRegister();
    component.onAuthPromptDismissed();

    const preview = TestBed.inject(ClientPreviewService);

    expect(component.authPromptOpen()).toBe(false);
    expect(preview.isSignedIn()).toBe(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith(
      '/admin/vista-cliente/tabs/reservar',
    );
    // Lo elegido va con él, para retomarlo en el resumen.
    expect(preview.takeDraft()).toEqual({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: component.date(),
      startTime: '10:00',
    });
  });

  it('en la vista de cliente retoma la cita con la que entró el cliente de ejemplo', () => {
    enterClientPreview();
    TestBed.inject(ClientPreviewService).signIn({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: component.today,
      startTime: '10:00',
    });

    component.ionViewWillEnter();
    flushResume();

    expect(component.step()).toBe('resumen');
    expect(component.slot()).toEqual(slot);
  });

  it('en la vista de cliente el primer paso vuelve al escaparate del panel', () => {
    enterClientPreview();
    component.ionViewWillEnter();
    flushShopWindow();

    component.back();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/vista-cliente');
  });

  it('retoma la reserva en el resumen, con todo lo que ya había elegido', () => {
    pendingBooking.save({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: component.today,
      startTime: '10:00',
    });

    component.ionViewWillEnter();
    flushResume();

    expect(component.step()).toBe('resumen');
    expect(component.barber()?.id).toBe('b1');
    expect(component.service()?.id).toBe('s1');
    expect(component.date()).toBe(component.today);
    expect(component.slot()).toEqual(slot);
    // El borrador se consume: ya está dentro del asistente.
    expect(pendingBooking.has()).toBe(false);
  });

  it('confirma la reserva retomada sin que el usuario elija nada otra vez', () => {
    pendingBooking.save({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: component.today,
      startTime: '10:00',
    });
    component.ionViewWillEnter();
    flushResume();

    component.confirm();

    const request = http.expectOne(`${environment.apiUrl}/me/bookings`);
    expect(request.request.body).toEqual({
      resourceId: 'b1',
      serviceId: 's1',
      date: component.today,
      startTime: '10:00',
    });
    request.flush({
      id: 'a1',
      status: 'PENDING',
      date: component.today,
      startTime: '10:00',
      endTime: '10:30',
      partySize: null,
      notes: null,
      client: {
        id: 'c1',
        name: 'Cliente',
        phone: '600600600',
        email: null,
      },
      resource: { id: 'b1', name: 'Ana López', kind: 'STAFF' },
      service: {
        id: 's1',
        name: 'Corte clásico',
        durationMinutes: 30,
        price: 150,
      },
      reminderSentAt: null,
    });

    expect(component.confirmed()?.id).toBe('a1');
  });

  it('manda a elegir otra hora si la suya se ocupó mientras creaba la cuenta', () => {
    pendingBooking.save({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: component.today,
      startTime: '10:00',
    });

    component.ionViewWillEnter();
    flushResume([{ startTime: '11:00', endTime: '11:30' }]);

    expect(component.step()).toBe('horario');
    expect(component.slot()).toBeNull();
    expect(component.errorMessage()).not.toBeNull();
    // Lo demás sigue elegido: sólo falta la hora.
    expect(component.barber()?.id).toBe('b1');
    expect(component.service()?.id).toBe('s1');
  });

  it('el visitante puede salirse del primer paso: no tiene pestañas debajo', () => {
    isAuthenticated.set(false);
    component.ionViewWillEnter();
    flushShopWindow();

    expect(component.step()).toBe('servicio');
    expect(component.canGoBack()).toBe(true);

    component.back();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}`);
  });

  it('con sesión el primer paso sale al inicio del cliente', () => {
    component.ionViewWillEnter();
    flushShopWindow();

    expect(component.canGoBack()).toBe(true);

    component.back();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs`);
  });

  it('con algo elegido, salir pregunta antes y no se va si se sigue reservando', () => {
    advanceToSchedule();
    component.chooseSlot(slot);

    component.requestExit();

    expect(component.exitAlertOpen()).toBe(true);
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    // "Seguir reservando": la alerta se cierra sin más.
    component.onExitAlertDismissed();

    expect(component.exitAlertOpen()).toBe(false);
    expect(component.slot()).toEqual(slot);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('al confirmar la salida se va al cerrarse la alerta, sin nada elegido', () => {
    advanceToSchedule();
    component.chooseSlot(slot);
    component.requestExit();

    const leave = component.exitButtons.find((button) => button.role === 'destructive');
    (leave?.handler as () => void)();
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    component.onExitAlertDismissed();

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/n/${SLUG}/tabs`);
    expect(component.step()).toBe('servicio');
    expect(component.slot()).toBeNull();
  });

  it('la atrás de Android retrocede un paso sin soltar lo elegido', () => {
    const platform = TestBed.inject(Platform);
    let handler: (next: () => void) => void = () => undefined;
    vi.spyOn(platform.backButton, 'subscribeWithPriority').mockImplementation(
      (_priority, callback) => {
        handler = callback as (next: () => void) => void;
        return { unsubscribe: () => undefined } as ReturnType<
          typeof platform.backButton.subscribeWithPriority
        >;
      },
    );
    component.ionViewDidEnter();
    advanceToSchedule();
    component.chooseSlot(slot);
    component.continue();
    const next = vi.fn();

    handler(next);

    expect(component.step()).toBe('horario');
    expect(component.slot()).toEqual(slot);
    expect(next).not.toHaveBeenCalled();
  });

  it('la confirmación no lleva flecha: la cita ya está hecha', () => {
    advanceToSchedule();
    component.chooseSlot(slot);
    component.confirm();
    http.expectOne(`${environment.apiUrl}/me/bookings`).flush({
      id: 'a1',
      status: 'PENDING',
      date: component.date(),
      startTime: '10:00',
      endTime: '10:30',
      partySize: null,
      notes: null,
      client: {
        id: 'c1',
        name: 'Cliente',
        phone: '600600600',
        email: null,
      },
      resource: { id: 'b1', name: 'Ana López', kind: 'STAFF' },
      service: {
        id: 's1',
        name: 'Corte clásico',
        durationMinutes: 30,
        price: 150,
      },
      reminderSentAt: null,
    });

    expect(component.confirmed()).not.toBeNull();
    expect(component.canGoBack()).toBe(false);
  });

  it('desde un paso intermedio la flecha retrocede, no sale', () => {
    isAuthenticated.set(false);
    advanceToSchedule();

    component.back();

    expect(component.step()).toBe('servicio');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('descarta un borrador de un día que ya pasó', () => {
    pendingBooking.save({
      slug: SLUG,
      barberId: 'b1',
      serviceId: 's1',
      date: '2020-01-01',
      startTime: '10:00',
    });

    component.ionViewWillEnter();

    // Ni rastro del borrador: el asistente arranca pidiendo el servicio.
    flushShopWindow();
    expect(component.step()).toBe('servicio');
    expect(pendingBooking.has()).toBe(false);
  });

  describe('en un restaurante', () => {
    const big = {
      ...barber,
      id: 't1',
      name: 'Mesa 1',
      kind: 'TABLE' as const,
      capacity: 4,
      serviceIds: ['s1'],
    };
    const small = { ...big, id: 't2', name: 'Mesa 2', capacity: 2 };
    const dinner = { ...service, name: 'Cena', durationMinutes: 90 };

    function flushRestaurant(): void {
      http
        .expectOne(`${environment.apiUrl}/public/${SLUG}`)
        .flush({
          ...shopWindow([], [dinner]),
          type: 'RESTAURANT',
          resources: [big, small],
        });
    }

    it('pregunta para cuántas personas y sólo ofrece las mesas donde caben', () => {
      component.ionViewWillEnter();
      flushRestaurant();

      expect(component.title()).toBe('Personas y servicio');
      expect(component.maxPartySize()).toBe(4);

      component.chooseService(dinner);
      component.partySize.setValue(3);
      expect(component.barbers().map((item) => item.id)).toEqual(['t1']);

      // Sólo cabe en una mesa: se elige sola y se pasa al horario.
      component.continue();
      expect(component.step()).toBe('horario');

      const availability = http.expectOne(
        (request) =>
          request.url === `${environment.apiUrl}/public/${SLUG}/resources/t1/availability`,
      );
      expect(String(availability.request.params.get('partySize'))).toBe('3');
      availability.flush({
        date: component.date(),
        resourceId: 't1',
        serviceId: 's1',
        durationMinutes: 90,
        slots: [slot],
      });

      component.chooseSlot(slot);
      component.continue();
      component.confirm();

      const request = http.expectOne(`${environment.apiUrl}/me/bookings`);
      expect(request.request.body).toEqual({
        resourceId: 't1',
        serviceId: 's1',
        date: component.today,
        startTime: '10:00',
        partySize: 3,
      });
    });

    it('no deja seguir sin comensales ni con más de los que caben', () => {
      component.ionViewWillEnter();
      flushRestaurant();
      component.chooseService(dinner);

      component.partySize.setValue(null);
      expect(component.canContinue()).toBe(false);

      component.partySize.setValue(6);
      component.continue();

      expect(component.step()).toBe('servicio');
      expect(component.errorMessage()).toContain('6 personas');
    });

    it('suelta la mesa elegida si los comensales ya no caben', () => {
      component.ionViewWillEnter();
      flushRestaurant();
      component.chooseService(dinner);
      component.continue();
      component.chooseBarber(small);

      component.partySize.setValue(4);

      expect(component.barber()).toBeNull();
    });
  });
});
