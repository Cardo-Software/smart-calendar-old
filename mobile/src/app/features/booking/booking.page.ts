import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  IonAlert,
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonHeader,
  IonIcon,
  IonModal,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  Platform,
} from '@ionic/angular/standalone';
import type {
  AlertButton,
  DatetimeCustomEvent,
} from '@ionic/angular/standalone';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  checkmarkCircleOutline,
  chevronBackOutline,
  closeOutline,
} from 'ionicons/icons';
import { forkJoin } from 'rxjs';

import { apiErrorMessage } from '../../api/api-error.types';
import { AvailabilityApi } from '../../api/availability.api';
import { BookingsApi } from '../../api/bookings.api';
import type { Booking } from '../../api/bookings.types';
import type { AvailabilitySlot } from '../../api/availability.types';
import type { PublicFloorPlan } from '../../api/floor-plans.types';
import { PublicBusinessApi } from '../../api/public-business.api';
import type {
  PublicBusiness,
  PublicResource,
  PublicService,
} from '../../api/public-business.types';
import type { PendingBookingDraft } from '../../core/booking/pending-booking-draft';
import { PendingBookingService } from '../../core/booking/pending-booking.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { BarberPickerComponent } from '../../shared/components/barber-picker.component';
import { CapacityStepperComponent } from '../../shared/components/capacity-stepper.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { ServicePickerComponent } from '../../shared/components/service-picker.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { SlotPickerComponent } from '../../shared/components/slot-picker.component';
import { VERTICAL_ICONS } from '../../shared/utils/business-verticals';
import {
  formatDateTime,
  formatLongDate,
  formatTime,
  today,
} from '../../shared/utils/calendar-day';
import { formatPrice } from '../../shared/utils/money';
import { TablePickerComponent } from './components/table-picker.component';

/**
 * Los pasos de la reserva, en el orden en que se recorren: primero a qué
 * viene y después con quién, como en la web. Un restaurante con plano
 * pregunta la hora antes que la mesa (`mesa`): así el plano enseña qué mesas
 * quedan libres a esa hora.
 */
type BookingStep = 'servicio' | 'barbero' | 'horario' | 'mesa' | 'resumen';

/** El de quién atiende depende del giro: "Elige estilista", "Elige mesa"… */
const STEP_TITLES: Record<Exclude<BookingStep, 'barbero' | 'mesa'>, string> = {
  servicio: 'Elige servicio',
  horario: 'Elige día y hora',
  resumen: 'Confirma tu cita',
};

/** Lo habitual en una mesa: se empieza ahí y se ajusta. */
const DEFAULT_PARTY_SIZE = 2;

/**
 * Asistente de reserva. Cada paso depende del anterior: sólo se enseña a
 * quien ofrece el servicio elegido, y las horas libres sólo se pueden
 * calcular sabiendo ya servicio, barbero y día. Por eso el estado vive aquí y
 * los pasos son componentes tontos: reciben una lista y devuelven la
 * elección.
 *
 * Todo lo que necesita para elegir cabe en una llamada al escaparate, que
 * además es pública: el visitante recorre el asistente entero sin cuenta y
 * sólo se le pide al confirmar.
 */
@Component({
  selector: 'app-booking',
  imports: [
    ReactiveFormsModule,
    IonAlert,
    IonButton,
    IonButtons,
    IonContent,
    IonDatetime,
    IonHeader,
    IonIcon,
    IonModal,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToolbar,
    BarberPickerComponent,
    CapacityStepperComponent,
    EmptyStateComponent,
    ServicePickerComponent,
    SkeletonComponent,
    SlotPickerComponent,
    TablePickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booking.page.html',
  styleUrls: ['./booking.page.scss'],
})
export class BookingPage {
  private readonly publicApi = inject(PublicBusinessApi);
  private readonly businessContext = inject(BusinessContextService);
  private readonly availabilityApi = inject(AvailabilityApi);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly pendingBooking = inject(PendingBookingService);
  private readonly clientPreview = inject(ClientPreviewService);
  private readonly router = inject(Router);
  private readonly platform = inject(Platform);

  /** La atrás de Android, mientras esta pantalla está a la vista. */
  private hardwareBack: { unsubscribe(): void } | null = null;

  /**
   * El barbero con el que se entra desde su ficha: `/n/<slug>/tabs/reservar?barberId=…`,
   * atado a esta señal por `withComponentInputBinding`. Vacío cuando se entra
   * por el botón central, que es cuando hay que elegir barbero.
   */
  readonly barberId = input<string | undefined>(undefined);

  /** Hoy: día por defecto del calendario y su mínimo, nadie reserva ayer. */
  readonly today = today();

  readonly step = signal<BookingStep>('servicio');
  /** El escaparate entero: de aquí salen los barberos y el catálogo. */
  private readonly shopWindow = signal<PublicBusiness | null>(null);
  /** El barbero de la ficha desde la que se entró: sólo sus servicios. */
  private readonly lockedBarber = signal<PublicResource | null>(null);
  /**
   * Se saltó la lista de barberos —lo fijó la ficha o sólo uno ofrece el
   * servicio—, así que desde el horario se vuelve directo al servicio.
   */
  private readonly barberSkipped = signal(false);
  readonly slots = signal<AvailabilitySlot[]>([]);
  readonly barber = signal<PublicResource | null>(null);
  readonly service = signal<PublicService | null>(null);
  readonly date = signal(this.today);
  readonly slot = signal<AvailabilitySlot | null>(null);
  readonly confirmed = signal<Booking | null>(null);

  /** El plano a la hora elegida, con lo libre de cada mesa. */
  readonly floorPlan = signal<PublicFloorPlan | null>(null);
  readonly isLoadingPlan = signal(false);

  /** La hoja que pide cuenta. Sólo la ve quien confirma sin sesión. */
  readonly authPromptOpen = signal(false);

  /** A dónde ir en cuanto la hoja termine de cerrarse. */
  private pendingUrl: string | null = null;

  /** La pregunta de si de verdad se sale, con algo ya elegido. */
  readonly exitAlertOpen = signal(false);

  /** Se dijo que sí: se sale cuando la alerta termine de cerrarse. */
  private exitConfirmed = false;

  readonly exitButtons: AlertButton[] = [
    { text: 'Seguir reservando', role: 'cancel' },
    {
      text: 'Salir',
      role: 'destructive',
      handler: () => {
        this.exitConfirmed = true;
      },
    },
  ];

  readonly isLoading = signal(false);
  readonly isLoadingSlots = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  /**
   * Cómo llama este negocio a quien atiende. El asistente se escribió para
   * una barbería, pero el mismo sirve a un spa o a un restaurante.
   */
  private readonly vertical = this.businessContext.vertical;

  readonly resourceOne = computed(() => this.vertical().resourceOne);
  readonly resourceIcon = computed(() => this.vertical().icon);

  /**
   * Un restaurante pregunta para cuántas personas es, junto al servicio: el
   * backend no acepta una mesa sin comensales, y sólo sirven las mesas donde
   * caben.
   */
  readonly asksPartySize = computed(
    () => this.vertical().resourceKind === 'TABLE',
  );
  readonly partySize = new FormControl<number | null>(DEFAULT_PARTY_SIZE);
  /** El número del stepper como señal, para filtrar las mesas al cambiarlo. */
  readonly partySizeValue = toSignal(this.partySize.valueChanges, {
    initialValue: this.partySize.value,
  });
  /** No se puede pedir más de lo que cabe en la mesa más grande. */
  readonly maxPartySize = computed(() => {
    const capacities = (this.shopWindow()?.resources ?? [])
      .map((resource) => resource.capacity ?? 0)
      .filter((capacity) => capacity > 0);

    return capacities.length > 0 ? Math.max(...capacities) : 500;
  });

  /**
   * La mesa se elige sobre el plano: restaurante que colocó sus mesas, sin
   * una mesa ya fijada desde su ficha.
   */
  readonly onPlan = computed(
    () =>
      this.asksPartySize() &&
      !!this.shopWindow()?.hasFloorPlan &&
      this.lockedBarber() === null,
  );

  /** Servicios que alguien ofrece; desde una ficha, sólo los de ese barbero. */
  readonly services = computed<PublicService[]>(() => {
    const business = this.shopWindow();

    if (!business) {
      return [];
    }

    const locked = this.lockedBarber();
    const offered = new Set(
      (locked ? [locked] : business.resources).flatMap(
        (item) => item.serviceIds,
      ),
    );

    return business.services.filter((item) => offered.has(item.id));
  });

  /** Quién ofrece el servicio elegido; sin servicio, nadie todavía. */
  readonly barbers = computed<PublicResource[]>(() => {
    const business = this.shopWindow();
    const service = this.service();

    if (!business || !service) {
      return [];
    }

    return business.resources.filter(
      (item) => item.serviceIds.includes(service.id) && this.fits(item),
    );
  });

  /** Un negocio sin nadie dado de alta no tiene nada que ofrecer todavía. */
  readonly hasResources = computed(
    () => (this.shopWindow()?.resources.length ?? 0) > 0,
  );

  readonly emptyBarbersMessage = computed(
    () =>
      `Todavía no hay ${this.vertical().resourceMany.toLowerCase()} ` +
      'disponibles para reservar.',
  );

  readonly title = computed(() => {
    const step = this.step();

    if (this.confirmed()) {
      return 'Cita reservada';
    }

    if (step === 'servicio' && this.asksPartySize()) {
      return 'Personas y servicio';
    }

    return step === 'barbero' || step === 'mesa'
      ? `Elige ${this.resourceOne().toLowerCase()}`
      : STEP_TITLES[step];
  });

  /*
   * En el primer paso no hay paso anterior, pero sí salida, y hace falta con
   * sesión y sin ella: al asistente se entra de un botón —el del escaparate o
   * el de la barra— y cambiar de idea en la lista de barberos no debería
   * costar más que entrar. Sólo la confirmación se queda sin flecha: la cita
   * ya está hecha y detrás no hay nada a lo que volver.
   */
  readonly canGoBack = computed(() => this.confirmed() === null);

  readonly backLabel = computed(() =>
    this.step() === 'servicio' ? 'Volver al inicio' : 'Volver al paso anterior',
  );

  /**
   * Ya se eligió algo que tenía alternativa: empezar de nuevo tiene qué
   * soltar. El barbero de la ficha o lo único que había no cuentan.
   */
  readonly hasChoices = computed(
    () =>
      this.slot() !== null ||
      (this.service() !== null && this.services().length > 1) ||
      (this.barber() !== null && !this.barberSkipped()),
  );

  /** Lo que falta elegir en el paso visible para poder seguir. */
  readonly canContinue = computed(() => {
    switch (this.step()) {
      case 'servicio':
        return (
          this.service() !== null &&
          (!this.asksPartySize() || !!this.partySizeValue())
        );
      case 'barbero':
      case 'mesa':
        return this.barber() !== null;
      case 'horario':
        return this.slot() !== null;
      default:
        return false;
    }
  });

  readonly readableDate = computed(() => formatLongDate(this.date()));

  /** "7:00 p. m. – 7:30 p. m.": de cuándo a cuándo es la cita. */
  readonly readableSlot = computed(() => {
    const slot = this.slot();

    return slot
      ? `${formatTime(slot.startTime)} – ${formatTime(slot.endTime)}`
      : '';
  });

  /**
   * El costo del servicio elegido, ya formateado, o `null` si el negocio no
   * le puso precio: en ese caso el resumen no enseña la fila del costo, que
   * es preferible a confirmar una cita con un importe inventado.
   */
  readonly servicePrice = computed(() => {
    const price = this.service()?.price ?? null;

    return price === null ? null : formatPrice(price);
  });

  /*
   * El escaparate no publica el horario de cada recurso, así que aquí no hay
   * con qué apagar los días que el barbero libra: se dejan todos tocables y
   * es la lista de horas, vacía, la que dice que ese día no hay nada. La
   * defensa de verdad nunca estuvo aquí —el backend no ofrece huecos un día
   * que no se trabaja—, esto era el atajo que ahorraba el viaje.
   */

  constructor() {
    inject(DestroyRef).onDestroy(() => this.ionViewWillLeave());

    addIcons({
      ...VERTICAL_ICONS,
      checkmarkCircleOutline,
      chevronBackOutline,
      closeOutline,
    });

    /*
     * La primera carga no puede colgar de `ionViewWillEnter`: fuera de las
     * pestañas —el asistente del visitante, al que se entra desde el
     * escaparate— Ionic no llega a llamarlo, y la lista de barberos se queda
     * vacía sin que nadie pida nada. Así que se entra desde aquí, como hacen
     * el inicio y la bienvenida.
     *
     * Va en el mismo efecto que el barbero de la URL y no suelto en el
     * constructor: son dos maneras de entrar, no dos cargas, y separarlas
     * pedía el escaparate dos veces a quien llega desde la ficha de un
     * barbero. `untracked` porque lo de dentro lee señales que él mismo
     * cambia, y si contaran como dependencias el efecto se perseguiría.
     *
     * El gancho de Ionic sigue puesto para las vueltas a la pestaña; entrar
     * dos veces no pide dos veces, que `needsShopWindow` lo corta.
     */
    effect(() => {
      const barberId = this.barberId();

      untracked(() => {
        if (barberId) {
          this.startWithBarber(barberId);
        } else {
          this.enter();
        }
      });
    });

    // Otra reserva, un horario nuevo o una baja en el catálogo cambian lo que
    // se puede elegir: el asistente se pone al día sin que haya que salir.
    inject(LiveUpdatesService)
      .changes('resources', 'services', 'bookings')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.refresh());

    // Más comensales pueden no caber en la mesa ya elegida: se suelta, y con
    // ella la hora, que era de esa mesa.
    this.partySize.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const barber = this.barber();

      if (barber && !this.fits(barber)) {
        this.barber.set(null);
        this.slot.set(null);
        this.slots.set([]);
      }
    });
  }

  /**
   * La atrás de Android hace lo de la flecha: un paso atrás sin perder lo
   * elegido, y en el primero, salir (preguntando si hay algo elegido). Con la
   * cita ya hecha no hay pasos: sale como siempre.
   */
  ionViewDidEnter(): void {
    this.hardwareBack?.unsubscribe();
    this.hardwareBack = this.platform.backButton.subscribeWithPriority(
      10,
      (processNextHandler) => {
        if (this.canGoBack()) {
          this.back();
        } else {
          processNextHandler();
        }
      },
    );
  }

  ionViewWillLeave(): void {
    this.hardwareBack?.unsubscribe();
    this.hardwareBack = null;
  }

  ionViewWillEnter(): void {
    this.enter();
  }

  private enter(): void {
    // Volver a la pestaña después de reservar empieza una cita nueva: la
    // confirmación anterior ya se leyó y sólo estorbaría.
    if (this.confirmed()) {
      this.reset();
    }

    // Con un barbero en la URL el asistente ya arrancó con él; y a mitad de
    // una reserva no se empieza otra.
    if (this.barberId() || this.step() !== 'servicio') {
      return;
    }

    // Una reserva a medias manda sobre el asistente vacío: es exactamente lo
    // que el usuario estaba haciendo cuando se le pidió la cuenta. En la
    // vista de cliente no sale del teléfono —la de ahí sería de algún
    // visitante, no del dueño— sino de la propia vista, que se la lleva al
    // entrar como el cliente de ejemplo.
    const draft = this.clientPreview.isActive()
      ? this.clientPreview.takeDraft()
      : this.pendingBooking.takeAndClear(this.businessContext.slug());

    if (draft) {
      this.resume(draft);
    } else if (this.needsShopWindow()) {
      this.loadShopWindow();
    }
  }

  /**
   * Elegir sólo marca: se avanza con "Continuar". Otro servicio suelta lo
   * que dependía del anterior (con quién, el día y la hora).
   */
  chooseService(service: PublicService): void {
    if (this.service()?.id !== service.id) {
      this.barber.set(null);
      this.slot.set(null);
      this.slots.set([]);
      this.date.set(this.today);
    }

    this.service.set(service);
  }

  chooseBarber(barber: PublicResource): void {
    if (this.barber()?.id !== barber.id) {
      this.slot.set(null);
    }

    this.barber.set(barber);
  }

  changeDate(event: DatetimeCustomEvent): void {
    const value = event.detail.value;
    const picked = Array.isArray(value) ? value[0] : value;

    if (!picked) {
      return;
    }

    // ion-datetime devuelve un ISO completo; sólo interesa el día natural.
    const day = picked.slice(0, 10);

    if (day === this.date()) {
      return;
    }

    this.date.set(day);
    this.slot.set(null);
    // Sobre el plano la mesa era de esa hora: se vuelve a elegir.
    if (this.onPlan()) {
      this.barber.set(null);
    }
    this.loadAvailability();
  }

  chooseSlot(slot: AvailabilitySlot): void {
    // Sobre el plano, otra hora puede dejar sin lugar la mesa ya elegida.
    if (this.onPlan() && this.slot()?.startTime !== slot.startTime) {
      this.barber.set(null);
    }

    this.slot.set(slot);
  }

  /** Toque en una mesa libre del plano (o de la lista de las que no están). */
  chooseTable(tableId: string): void {
    const table = this.shopWindow()?.resources.find(
      (item) => item.id === tableId,
    );

    if (table) {
      this.barber.set(table);
    }
  }

  /** "Continuar": al paso siguiente con lo elegido en este. */
  continue(): void {
    if (!this.canContinue()) {
      return;
    }

    switch (this.step()) {
      case 'servicio':
        this.continueFromService();
        break;
      case 'barbero':
        this.step.set('horario');
        this.loadAvailability();
        break;
      case 'horario':
        if (this.onPlan()) {
          this.step.set('mesa');
          this.loadFloorPlan();
        } else {
          this.step.set('resumen');
        }
        break;
      case 'mesa':
        this.step.set('resumen');
        break;
    }
  }

  confirm(): void {
    const barber = this.barber();
    const service = this.service();
    const slot = this.slot();

    if (!barber || !service || !slot || this.isSubmitting()) {
      return;
    }

    /*
     * Sin sesión no hay a nombre de quién reservar, pero tampoco hay motivo
     * para haber pedido la cuenta antes: se guarda lo elegido y se pide aquí,
     * que es donde hace falta. Al volver identificado, el asistente se rehace
     * solo en este mismo paso.
     *
     * En la vista de cliente la hoja sale igual, que es lo que ve un
     * visitante, pero lo elegido no se guarda en el teléfono: se lo lleva la
     * propia vista al entrar como el cliente de ejemplo.
     */
    if (!this.businessContext.isClientHere()) {
      if (!this.clientPreview.isActive()) {
        this.pendingBooking.save(this.draftOf(barber, service, slot));
      }
      this.authPromptOpen.set(true);

      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.bookingsApi
      .create({
        resourceId: barber.id,
        serviceId: service.id,
        date: this.date(),
        startTime: slot.startTime,
        partySize: this.partySizeForRequest(),
      })
      .subscribe({
        next: (booking) => {
          this.isSubmitting.set(false);
          this.confirmed.set(booking);
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(apiErrorMessage(error));
          // El motivo habitual es que esa hora acaba de ocuparse, así que se
          // vuelve a elegir sobre la disponibilidad recién consultada.
          this.slot.set(null);
          this.step.set('horario');
          this.loadAvailability();
        },
      });
  }

  goToRegister(): void {
    this.leaveTo(this.businessContext.url('registro'));
  }

  goToLogin(): void {
    this.leaveTo(this.businessContext.url('login'));
  }

  /**
   * La hoja ya está fuera de la pantalla: es el momento de navegar. Si se
   * navegara al tocar el botón, la página se destruiría antes de que Ionic
   * llegara a cerrarla y la hoja se quedaría encima de la pantalla de entrar.
   */
  onAuthPromptDismissed(): void {
    this.authPromptOpen.set(false);

    const url = this.pendingUrl;
    this.pendingUrl = null;

    if (url) {
      void this.router.navigateByUrl(url);
    }
  }

  back(): void {
    this.errorMessage.set(null);

    // Desde el primer paso no se retrocede, se sale.
    if (this.step() === 'servicio') {
      this.requestExit();
      return;
    }

    this.step.set(this.previousStep());

    // Al resumen se pudo llegar sin pasar por el plano (al volver de crear la
    // cuenta): al regresar a la mesa, el plano se pide entonces.
    if (this.step() === 'mesa' && this.floorPlan() === null) {
      this.loadFloorPlan();
    }
  }

  /**
   * La × de la cabecera, y la flecha del primer paso: salir de la reserva.
   * Con algo ya elegido se pregunta antes, porque se pierde.
   */
  requestExit(): void {
    if (this.hasChoices()) {
      this.exitAlertOpen.set(true);
    } else {
      this.leave();
    }
  }

  /**
   * La alerta ya está fuera de la pantalla: si se dijo que sí, se sale. Como
   * con la hoja de la cuenta, navegar antes la dejaría encima de la pantalla
   * siguiente.
   */
  onExitAlertDismissed(): void {
    this.exitAlertOpen.set(false);

    if (this.exitConfirmed) {
      this.exitConfirmed = false;
      this.leave();
    }
  }

  /**
   * "Empezar de nuevo": suelta lo elegido y vuelve al primer paso. El barbero
   * de la ficha desde la que se entró sigue fijado y, como al entrar, si sólo
   * ofrece un servicio no hay nada que preguntar.
   */
  restart(): void {
    const locked = this.lockedBarber();

    this.reset();
    this.lockedBarber.set(locked);

    const services = this.services();
    if (locked && services.length === 1) {
      this.chooseService(services[0]);
      this.skipServiceStep();
    }
  }

  /** Deja el asistente como recién abierto, sin volver a pedir el escaparate. */
  reset(): void {
    this.step.set('servicio');
    this.lockedBarber.set(null);
    this.barberSkipped.set(false);
    this.barber.set(null);
    this.service.set(null);
    this.slot.set(null);
    this.slots.set([]);
    this.floorPlan.set(null);
    this.date.set(this.today);
    this.partySize.setValue(DEFAULT_PARTY_SIZE);
    this.confirmed.set(null);
    this.errorMessage.set(null);
  }

  /** "Viernes 30 de octubre, 7:00 p. m.": abre la frase de la cita hecha. */
  bookedAt(booking: Booking): string {
    const text = formatDateTime(booking.date, booking.startTime);

    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /**
   * Fuera del asistente, sin nada elegido para la próxima vez: a su inicio
   * quien tiene sesión y al escaparate quien todavía no tiene cuenta, que es
   * de donde vino.
   */
  private leave(): void {
    this.reset();
    void this.router.navigateByUrl(
      this.businessContext.isClientHere()
        ? this.businessContext.url('tabs')
        : this.businessContext.url(),
    );
  }

  /**
   * Tras el servicio se pregunta con quién. Si sólo una persona (o mesa) lo
   * ofrece, o se entró desde su ficha, no hay nada que preguntar y se pasa
   * directo al horario.
   */
  private continueFromService(): void {
    const locked = this.lockedBarber();
    const candidates = locked
      ? [locked].filter((item) => this.fits(item))
      : this.barbers();

    if (candidates.length === 0 && this.asksPartySize()) {
      this.errorMessage.set(
        `No hay ${this.vertical().resourceMany.toLowerCase()} para ` +
          `${this.partySize.value} personas. Prueba con menos.`,
      );
      return;
    }

    this.errorMessage.set(null);

    // Con plano no se elige mesa todavía: primero la hora, luego el salón.
    if (this.onPlan()) {
      this.barber.set(null);
      this.barberSkipped.set(false);
      this.step.set('horario');
      this.loadAvailability();
      return;
    }

    if (candidates.length === 1) {
      this.barberSkipped.set(true);
      this.chooseBarber(candidates[0]);
      this.step.set('horario');
      this.loadAvailability();
      return;
    }

    this.barberSkipped.set(false);
    this.step.set('barbero');
  }

  /**
   * Con el único servicio ya marcado, al paso siguiente. Un restaurante se
   * queda: ahí mismo se pregunta para cuántas personas es.
   */
  private skipServiceStep(): void {
    if (!this.asksPartySize()) {
      this.continue();
    }
  }

  /** Si los comensales caben en esa mesa; quien atiende siempre sirve. */
  private fits(resource: PublicResource): boolean {
    const party = this.asksPartySize() ? this.partySizeValue() : null;

    return !party || resource.capacity === null || resource.capacity >= party;
  }

  /** Sólo un restaurante manda comensales; al resto el backend los ignora. */
  private partySizeForRequest(): number | undefined {
    return this.asksPartySize()
      ? (this.partySize.value ?? undefined)
      : undefined;
  }

  /** A dónde lleva la flecha desde el paso actual. */
  private previousStep(): BookingStep {
    switch (this.step()) {
      case 'resumen':
        return this.onPlan() ? 'mesa' : 'horario';
      case 'mesa':
        return 'horario';
      case 'horario':
        return this.barberSkipped() || this.onPlan() ? 'servicio' : 'barbero';
      default:
        return 'servicio';
    }
  }

  /**
   * Entrar con el barbero ya elegido desde su ficha. Sólo se ofrecen sus
   * servicios, y si ofrece uno solo se salta también ese paso y aterriza
   * directamente en el calendario.
   */
  private startWithBarber(barberId: string): void {
    this.reset();
    this.loadShopWindow(barberId);
  }

  /**
   * Cierra la hoja y, cuando termine de cerrarse, va a `url`.
   *
   * En la vista de cliente no hay cuenta que crear ni con la que entrar: se
   * entra como el cliente de ejemplo, con lo elegido, y se vuelve al resumen
   * dentro de sus pestañas, que es a donde vuelve un cliente de verdad.
   */
  private leaveTo(url: string): void {
    if (this.clientPreview.isActive()) {
      const barber = this.barber();
      const service = this.service();
      const slot = this.slot();

      this.clientPreview.signIn(
        barber && service && slot ? this.draftOf(barber, service, slot) : null,
      );
      this.pendingUrl = this.businessContext.url('tabs', 'reservar');
    } else {
      this.pendingUrl = url;
    }

    this.authPromptOpen.set(false);
  }

  /** Lo elegido, tal y como se retoma después de entrar. */
  private draftOf(
    barber: PublicResource,
    service: PublicService,
    slot: AvailabilitySlot,
  ): PendingBookingDraft {
    return {
      slug: this.businessContext.slug(),
      barberId: barber.id,
      serviceId: service.id,
      date: this.date(),
      startTime: slot.startTime,
      partySize: this.partySizeForRequest(),
    };
  }

  /**
   * Rehace el asistente desde el borrador y lo deja en el resumen, a un toque
   * de confirmar. Las tres peticiones van juntas porque el resumen las
   * necesita todas: el nombre del barbero, el del servicio y la hora. Esta
   * última, además, se comprueba contra la disponibilidad de ahora mismo:
   * entre que el visitante eligió esa hora y terminó de crear su cuenta, otro
   * ha podido quedársela.
   */
  private resume(draft: PendingBookingDraft): void {
    this.reset();
    this.isLoading.set(true);

    if (draft.partySize) {
      this.partySize.setValue(draft.partySize);
    }

    forkJoin({
      business: this.publicApi.get(draft.slug),
      availability: this.availabilityApi.get(draft.slug, draft.barberId, {
        date: draft.date,
        serviceId: draft.serviceId,
        partySize: draft.partySize,
      }),
    }).subscribe({
      next: ({ business, availability }) => {
        this.isLoading.set(false);
        this.shopWindow.set(business);
        this.businessContext.remember(business);

        const barber = business.resources.find(
          (item) => item.id === draft.barberId,
        );
        const services = barber ? this.servicesOf(barber) : [];
        const service = services.find((item) => item.id === draft.serviceId);

        if (!barber || !service) {
          this.startOver(
            'El servicio que habías elegido ya no está disponible.',
          );
          return;
        }

        this.service.set(service);
        this.barber.set(barber);
        // Si nadie más ofrece el servicio, la lista de barberos sobraba.
        this.barberSkipped.set(this.barbers().length === 1);
        this.date.set(draft.date);
        this.slots.set(availability.slots);

        const slot = availability.slots.find(
          (item) => item.startTime === draft.startTime,
        );

        if (!slot) {
          this.errorMessage.set(
            'Esa hora se ocupó mientras creabas tu cuenta. Elige otra.',
          );
          this.step.set('horario');
          return;
        }

        this.slot.set(slot);
        this.step.set('resumen');
      },
      error: () => {
        this.isLoading.set(false);
        this.startOver('No pudimos recuperar tu cita. Vuelve a elegirla.');
      },
    });
  }

  /** Vuelta al primer paso con el motivo a la vista. */
  private startOver(message: string): void {
    this.reset();
    this.loadShopWindow();
    // Después de loadShopWindow, que empieza limpiando el mensaje anterior.
    this.errorMessage.set(message);
  }

  private needsShopWindow(): boolean {
    return this.shopWindow() === null && !this.isLoading();
  }

  /** Los servicios del catálogo que este barbero ofrece, y sólo esos. */
  private servicesOf(barber: PublicResource): PublicService[] {
    const offered = new Set(barber.serviceIds);

    return (this.shopWindow()?.services ?? []).filter((service) =>
      offered.has(service.id),
    );
  }

  /**
   * El escaparate: la ficha, quién atiende y el catálogo, de una vez. Con un
   * `barberId` se entra desde la ficha de un barbero: al llegar se le deja
   * fijado y, si sólo ofrece un servicio, se salta también ese paso.
   */
  private loadShopWindow(barberId?: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.publicApi.get(this.businessContext.slug()).subscribe({
      next: (business) => {
        this.shopWindow.set(business);
        this.businessContext.remember(business);
        this.isLoading.set(false);

        if (!barberId) {
          return;
        }

        const barber = business.resources.find((item) => item.id === barberId);

        if (!barber) {
          this.startOver(
            `Ese ${this.resourceOne().toLowerCase()} ya no está disponible.`,
          );
          return;
        }

        this.lockedBarber.set(barber);

        // Un barbero con un solo servicio no tiene nada que elegir.
        const services = this.services();
        if (services.length === 1) {
          this.chooseService(services[0]);
          this.skipServiceStep();
        }
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /**
   * El refresco que pide un cambio del negocio, sin esqueletos: vuelve a traer
   * el escaparate, pone al día lo ya elegido y, si se está eligiendo hora, las
   * horas libres. Con la cita ya reservada, o reservándose, no toca nada.
   */
  private refresh(): void {
    if (this.confirmed() || this.isSubmitting() || this.isLoading()) {
      return;
    }

    this.publicApi.get(this.businessContext.slug()).subscribe({
      next: (business) => {
        if (this.applyShopWindow(business)) {
          this.refreshSlots();
        }
      },
    });
  }

  /**
   * Cambia el escaparate por el recién llegado. Si lo elegido ya no existe, se
   * vuelve al paso donde se elige, con el motivo a la vista, y devuelve false.
   */
  private applyShopWindow(business: PublicBusiness): boolean {
    this.shopWindow.set(business);
    this.businessContext.remember(business);

    const locked = this.lockedBarber();

    if (locked) {
      const fresh = business.resources.find((item) => item.id === locked.id);

      if (!fresh) {
        this.reset();
        this.errorMessage.set('Lo que habías elegido ya no está disponible.');
        return false;
      }

      this.lockedBarber.set(fresh);
    }

    const chosenService = this.service();

    if (!chosenService) {
      return true;
    }

    const service = this.services().find(
      (item) => item.id === chosenService.id,
    );

    if (!service) {
      this.service.set(null);
      this.barber.set(null);
      this.slot.set(null);
      this.slots.set([]);
      this.step.set('servicio');
      this.errorMessage.set(
        'El servicio que habías elegido ya no está disponible.',
      );
      return false;
    }

    this.service.set(service);

    const chosenBarber = this.barber();

    if (!chosenBarber) {
      return true;
    }

    const barber = this.barbers().find((item) => item.id === chosenBarber.id);

    if (!barber) {
      this.barber.set(null);
      this.slot.set(null);
      this.slots.set([]);
      this.barberSkipped.set(false);
      this.step.set('barbero');
      this.errorMessage.set(
        `Ese ${this.resourceOne().toLowerCase()} ya no ofrece el servicio. Elige otro.`,
      );
      return false;
    }

    this.barber.set(barber);
    return true;
  }

  /**
   * Las horas libres del día a la vista, sin spinner. Si la hora elegida se
   * acaba de ocupar, se vuelve al calendario a elegir otra.
   */
  private refreshSlots(): void {
    const barber = this.barber();
    const service = this.service();
    const step = this.step();

    // Sobre el plano: las horas con mesa libre, o el salón de esa hora.
    if (this.onPlan()) {
      if (step === 'horario') {
        this.loadAvailability(false);
      } else if (step === 'mesa' || step === 'resumen') {
        this.loadFloorPlan(false);
      }
      return;
    }

    if (!barber || !service || (step !== 'horario' && step !== 'resumen')) {
      return;
    }

    this.availabilityApi
      .get(this.businessContext.slug(), barber.id, {
        date: this.date(),
        serviceId: service.id,
        partySize: this.partySizeForRequest(),
      })
      .subscribe({
        next: (availability) => {
          this.slots.set(availability.slots);

          const chosen = this.slot();

          if (
            chosen &&
            !availability.slots.some(
              (item) => item.startTime === chosen.startTime,
            )
          ) {
            this.slot.set(null);
            this.step.set('horario');
            this.errorMessage.set('Esa hora se acaba de ocupar. Elige otra.');
          }
        },
      });
  }

  /**
   * Las horas libres del día. Sobre el plano todavía no hay mesa: valen las
   * horas en que queda alguna mesa libre para el grupo.
   */
  private loadAvailability(showSpinner = true): void {
    const barber = this.barber();
    const service = this.service();

    if (this.onPlan()) {
      this.loadTableSlots(showSpinner);
      return;
    }

    if (!barber || !service) {
      return;
    }

    this.isLoadingSlots.set(true);

    this.availabilityApi
      .get(this.businessContext.slug(), barber.id, {
        date: this.date(),
        serviceId: service.id,
        partySize: this.partySizeForRequest(),
      })
      .subscribe({
        next: (availability) => {
          this.slots.set(availability.slots);
          this.isLoadingSlots.set(false);
        },
        error: (error: unknown) => {
          this.slots.set([]);
          this.isLoadingSlots.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  private loadTableSlots(showSpinner: boolean): void {
    const service = this.service();
    const party = this.partySize.value;

    if (!service || !party) {
      return;
    }

    this.isLoadingSlots.set(showSpinner);

    this.publicApi
      .tableSlots(this.businessContext.slug(), {
        date: this.date(),
        serviceId: service.id,
        partySize: party,
      })
      .subscribe({
        next: (availability) => {
          this.slots.set(availability.slots);
          this.isLoadingSlots.set(false);

          // La hora elegida ya no tiene mesa: se suelta, y con ella la mesa.
          const chosen = this.slot();
          if (
            chosen &&
            !availability.slots.some(
              (item) => item.startTime === chosen.startTime,
            )
          ) {
            this.slot.set(null);
            this.barber.set(null);
          }
        },
        error: (error: unknown) => {
          this.slots.set([]);
          this.isLoadingSlots.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /**
   * El salón a la hora elegida. Si la mesa ya elegida dejó de estar libre
   * (otra reserva, otra hora), se suelta y, desde el resumen, se vuelve a
   * elegir mesa.
   */
  private loadFloorPlan(showSpinner = true): void {
    const service = this.service();
    const slot = this.slot();
    const party = this.partySize.value;

    if (!service || !slot || !party) {
      return;
    }

    if (showSpinner) {
      this.isLoadingPlan.set(true);
    }

    this.publicApi
      .floorPlan(this.businessContext.slug(), {
        date: this.date(),
        time: slot.startTime,
        serviceId: service.id,
        partySize: party,
      })
      .subscribe({
        next: (plan) => {
          this.floorPlan.set(plan);
          this.isLoadingPlan.set(false);

          const chosen = this.barber();
          const table = [
            ...plan.plans.flatMap((canvas) => canvas.tables),
            ...plan.unplaced,
          ].find((item) => item.id === chosen?.id);

          if (chosen && table?.status !== 'FREE') {
            this.barber.set(null);

            if (this.step() === 'resumen') {
              this.step.set('mesa');
              this.errorMessage.set('Esa mesa se acaba de ocupar. Elige otra.');
            }
          }
        },
        error: (error: unknown) => {
          this.isLoadingPlan.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }
}
