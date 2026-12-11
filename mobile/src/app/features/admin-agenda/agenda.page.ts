import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonHeader,
  IonIcon,
  IonModal,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToast,
  IonToolbar,
} from '@ionic/angular/standalone';
import type {
  DatetimeCustomEvent,
  SegmentCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  calendarOutline,
  chevronBackOutline,
  chevronForwardOutline,
} from 'ionicons/icons';
import type { Subscription } from 'rxjs';

import { apiErrorMessage } from '../../api/api-error.types';
import { AgendaApi } from '../../api/agenda.api';
import type { Booking } from '../../api/bookings.types';
import { ResourcesApi } from '../../api/resources.api';
import type { Resource } from '../../api/resources.types';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import {
  formatLongDate,
  shiftCalendarDay,
  today,
} from '../../shared/utils/calendar-day';
import { AgendaCardComponent } from './components/agenda-card.component';
import { AppointmentDetailComponent } from './components/appointment-detail.component';
import { NewAppointmentComponent } from './components/new-appointment.component';

/** Valor del filtro cuando no se ha elegido recurso: la agenda de todos. */
const ALL_RESOURCES = 'todos';

/**
 * La agenda del día. En la web es un cronograma con una columna por recurso;
 * en un teléfono eso no cabe, así que el día se lee como lista ordenada por
 * hora y el recurso pasa a ser un filtro.
 *
 * La página se ocupa sólo del día: qué día es, de quién y qué hay. Lo que se
 * hace con una cita vive en la hoja de detalle, y agendar una nueva en su
 * propio asistente.
 */
@Component({
  selector: 'app-agenda',
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonDatetime,
    IonHeader,
    IonIcon,
    IonModal,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToast,
    IonToolbar,
    AgendaCardComponent,
    AppointmentDetailComponent,
    NewAppointmentComponent,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agenda.page.html',
  styleUrls: ['./agenda.page.scss'],
})
export class AgendaPage {
  private readonly agendaApi = inject(AgendaApi);
  private readonly resourcesApi = inject(ResourcesApi);
  private readonly router = inject(Router);

  /** La petición de las citas en curso, para no mezclar días. */
  private dayRequest: Subscription | null = null;

  /**
   * Llega en la URL (`?bookingId=`) cuando se entra desde el inicio tocando
   * una reserva: la agenda salta a su día y la abre.
   */
  readonly bookingId = input<string>();

  readonly allResources = ALL_RESOURCES;
  readonly today = today();

  readonly date = signal(this.today);
  readonly resourceFilter = signal<string | null>(null);
  readonly resources = signal<Resource[]>([]);
  readonly appointments = signal<Booking[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);

  readonly isCalendarOpen = signal(false);
  readonly isCreating = signal(false);
  readonly selected = signal<Booking | null>(null);

  readonly readableDate = computed(() => formatLongDate(this.date()));
  readonly isToday = computed(() => this.date() === this.today);
  readonly filterValue = computed(() => this.resourceFilter() ?? ALL_RESOURCES);

  /**
   * Lo que de verdad ocupó el día. Una cancelada sigue en la lista para que
   * el mostrador vea que existió, y una a la que nadie vino tampoco cuenta.
   */
  readonly activeCount = computed(
    () =>
      this.appointments().filter(
        (appointment) =>
          appointment.status !== 'CANCELLED' &&
          appointment.status !== 'NO_SHOW',
      ).length,
  );

  readonly confirmedCount = computed(
    () =>
      this.appointments().filter(
        (appointment) => appointment.status === 'CONFIRMED',
      ).length,
  );

  readonly pendingCount = computed(
    () =>
      this.appointments().filter(
        (appointment) => appointment.status === 'PENDING',
      ).length,
  );

  constructor() {
    addIcons({
      addOutline,
      calendarOutline,
      chevronBackOutline,
      chevronForwardOutline,
    });

    this.resourcesApi.list().subscribe({
      next: (resources) => this.resources.set(resources),
      error: () => this.resources.set([]),
    });

    // Ionic no llama a `ionViewWillEnter` en esta app: el día se pide aquí.
    // Si se entra con una reserva en la URL, es ella la que marca el día.
    effect(() => {
      const bookingId = this.bookingId();

      untracked(() => (bookingId ? this.openBooking(bookingId) : this.load()));
    });

    // Lo que el cliente hace por su lado —reservar, confirmar o cancelar desde
    // la app o desde el botón del correo— aparece en la agenda en el acto.
    inject(LiveUpdatesService)
      .panelChanges('bookings')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load({ silent: true }));
  }

  shiftDay(days: number): void {
    this.date.set(shiftCalendarDay(this.date(), days));
    this.load();
  }

  goToToday(): void {
    if (this.isToday()) {
      return;
    }

    this.date.set(this.today);
    this.load();
  }

  openCalendar(): void {
    this.isCalendarOpen.set(true);
  }

  closeCalendar(): void {
    this.isCalendarOpen.set(false);
  }

  pickDate(event: DatetimeCustomEvent): void {
    const value = event.detail.value;
    const picked = Array.isArray(value) ? value[0] : value;
    // ion-datetime devuelve un ISO completo; sólo interesa el día natural.
    const day = picked?.slice(0, 10);

    if (!day || day === this.date()) {
      return;
    }

    this.date.set(day);
    this.load();
  }

  changeResourceFilter(event: SegmentCustomEvent): void {
    const value = event.detail.value;

    if (typeof value !== 'string') {
      return;
    }

    this.resourceFilter.set(value === ALL_RESOURCES ? null : value);
    this.load();
  }

  openCreate(): void {
    this.isCreating.set(true);
  }

  closeCreate(): void {
    this.isCreating.set(false);
  }

  /** La cita nueva puede caer en otro día: la agenda se mueve hasta ella. */
  onCreated(appointment: Booking): void {
    this.isCreating.set(false);
    this.toastMessage.set('Cita agendada.');
    // Otro día se pide entero; el mismo se refresca sin vaciar la lista.
    const sameDay = appointment.date === this.date();
    this.date.set(appointment.date);
    this.load({ silent: sameDay });
  }

  openDetail(appointment: Booking): void {
    this.selected.set(appointment);
  }

  closeDetail(): void {
    this.selected.set(null);
  }

  /** La cita cambió: se cierra la hoja y el día se vuelve a pedir. */
  onAppointmentChanged(message: string): void {
    this.toastMessage.set(message);
    this.closeDetail();
    this.load({ silent: true });
  }

  onClientRequested(clientId: string): void {
    this.closeDetail();
    void this.router.navigate(['/admin/clientes', clientId]);
  }

  /** Salta al día de la reserva y la deja abierta encima. */
  private openBooking(bookingId: string): void {
    this.isLoading.set(true);

    this.agendaApi.get(bookingId).subscribe({
      next: (booking) => {
        this.date.set(booking.date);
        this.selected.set(booking);
        this.load();
      },
      error: () => this.load(),
    });
  }

  /**
   * Las citas del día. `silent` es el refresco que pide un aviso del
   * servidor, no el dueño: sin esqueleto —puede estar leyendo— y, si falla,
   * se queda lo que ya se veía. La hoja de una cita abierta sigue abierta,
   * con la cita al día.
   */
  private load({ silent = false } = {}): void {
    // Si estaba cargando a la vista, esta petición la sustituye y la carga
    // tiene que seguir a la vista hasta que ésta responda.
    const visible = !silent || this.isLoading();

    if (visible) {
      this.isLoading.set(true);
      this.errorMessage.set(null);
    }

    this.dayRequest?.unsubscribe();
    this.dayRequest = this.agendaApi
      .day({
        date: this.date(),
        resourceId: this.resourceFilter() ?? undefined,
      })
      .subscribe({
        next: (appointments) => {
          this.appointments.set(appointments);
          this.isLoading.set(false);

          const selected = this.selected();
          const fresh =
            selected && appointments.find((item) => item.id === selected.id);

          if (fresh) {
            this.selected.set(fresh);
          }
        },
        error: (error: unknown) => {
          if (visible) {
            this.isLoading.set(false);
            this.errorMessage.set(apiErrorMessage(error));
          }
        },
      });
  }
}
