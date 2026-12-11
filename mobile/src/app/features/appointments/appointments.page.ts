import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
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
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToast,
  IonToolbar,
} from '@ionic/angular/standalone';
import type {
  AlertButton,
  DatetimeCustomEvent,
  SegmentCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  calendarOutline,
  cashOutline,
  checkmarkOutline,
  closeOutline,
  pricetagOutline,
  star,
  starOutline,
  timeOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { AvailabilityApi } from '../../api/availability.api';
import type { AvailabilitySlot } from '../../api/availability.types';
import { BookingsApi } from '../../api/bookings.api';
import type { Booking, BookingScope } from '../../api/bookings.types';
import { PublicBusinessApi } from '../../api/public-business.api';
import { RATED_KEY } from '../../core/booking/review-prompt.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { StorageService } from '../../core/services/storage.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { SlotPickerComponent } from '../../shared/components/slot-picker.component';
import { VERTICAL_ICONS } from '../../shared/utils/business-verticals';
import { formatLongDate, today } from '../../shared/utils/calendar-day';
import { formatPrice } from '../../shared/utils/money';
import { StatusTagComponent } from '../../shared/components/status-tag.component';
import { AppointmentCardComponent } from './components/appointment-card.component';

const REVIEW_STARS_THRESHOLD = 4;

const EMPTY_STATES: Record<BookingScope, { heading: string; message: string }> = {
  upcoming: {
    heading: 'No tienes citas próximas',
    message: 'Cuando reserves una, la verás aquí.',
  },
  past: {
    heading: 'Todavía no tienes citas pasadas',
    message: 'Aquí quedarán las visitas que ya hiciste.',
  },
  all: {
    heading: 'Todavía no tienes citas',
    message: 'Reservar te toma un minuto.',
  },
};

/**
 * Mis citas: la lista del cliente, su detalle y las tres cosas que puede
 * hacer con una cita —confirmarla, reagendarla o cancelarla—. El detalle se
 * abre en una hoja sobre la lista y no en otra ruta, para que cerrar sea
 * volver.
 */
@Component({
  selector: 'app-appointments',
  imports: [
    IonAlert,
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
    AppointmentCardComponent,
    EmptyStateComponent,
    SkeletonComponent,
    SlotPickerComponent,
    StatusTagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appointments.page.html',
  styleUrls: ['./appointments.page.scss'],
})
export class AppointmentsPage {
  private readonly bookingsApi = inject(BookingsApi);
  private readonly availabilityApi = inject(AvailabilityApi);
  private readonly publicApi = inject(PublicBusinessApi);
  private readonly businessContext = inject(BusinessContextService);
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);

  readonly vertical = this.businessContext.vertical;

  readonly today = today();

  readonly scope = signal<BookingScope>('upcoming');
  readonly appointments = signal<Booking[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly selected = signal<Booking | null>(null);
  readonly isRescheduling = signal(false);
  readonly rescheduleDate = signal(this.today);
  readonly slots = signal<AvailabilitySlot[]>([]);
  readonly isLoadingSlots = signal(false);
  readonly isWorking = signal(false);

  readonly toastMessage = signal<string | null>(null);
  private readonly ratedIds = signal<string[]>(this.readRatedIds());
  private readonly reviewUrl = signal<string | null>(null);
  private readonly businessName = signal('');
  readonly givenStars = signal(0);

  /** "¡Gracias por confirmar!": la invitación a calificar tras confirmar. */
  readonly isThanking = signal(false);

  readonly thanksMessage = computed(
    () =>
      `¿Nos regalas una reseña de ${this.businessName()} en Google? Nos ` +
      'ayuda muchísimo.',
  );

  readonly thanksButtons: AlertButton[] = [
    { text: 'Quizá después', role: 'cancel' },
    { text: 'Dejar reseña', handler: () => this.openReviews() },
  ];

  readonly selectedReadableDate = computed(() => {
    const appointment = this.selected();

    return appointment ? formatLongDate(appointment.date) : '';
  });

  /** El costo congelado llega en pesos; se enseña como importe. */
  readonly formatPrice = formatPrice;

  /** Lo que se dice cuando el filtro no trae nada: cada uno, a su manera. */
  readonly emptyState = computed(() => EMPTY_STATES[this.scope()]);


  constructor() {
    addIcons({
      ...VERTICAL_ICONS,
      addOutline,
      calendarOutline,
      cashOutline,
      checkmarkOutline,
      closeOutline,
      pricetagOutline,
      star,
      starOutline,
      timeOutline,
    });

    this.loadReviewUrl();

    // La lista se pide ya, sin esperar al gancho de Ionic: con esta versión
    // de Angular no llega a llamarse y la pantalla se quedaba vacía teniendo
    // citas. El gancho sigue puesto para refrescar al volver a la pestaña.
    this.load();

    // Si el negocio confirma, cancela o mueve una cita, se ve sin salir.
    const liveUpdates = inject(LiveUpdatesService);

    liveUpdates
      .changes('bookings')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.refresh());

    liveUpdates
      .changes('profile')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.loadReviewUrl());
  }

  ionViewWillEnter(): void {
    this.load();
  }

  readableDate(appointment: Booking): string {
    return formatLongDate(appointment.date);
  }

  /** Terminada, confirmada y todavía sin calificar. */
  canReview(appointment: Booking): boolean {
    if (appointment.status !== 'CONFIRMED') {
      return false;
    }

    if (this.ratedIds().includes(appointment.id)) {
      return false;
    }

    return new Date(`${appointment.date}T${appointment.endTime}`) < new Date();
  }

  changeScope(event: SegmentCustomEvent): void {
    const value = event.detail.value;

    if (typeof value !== 'string') {
      return;
    }

    this.scope.set(value as BookingScope);
    this.load();
  }

  goToBooking(): void {
    void this.router.navigateByUrl(this.businessContext.url('tabs', 'reservar'));
  }

  openDetail(appointment: Booking): void {
    this.givenStars.set(0);
    this.isRescheduling.set(false);
    this.errorMessage.set(null);
    this.selected.set(appointment);
  }

  closeDetail(): void {
    this.selected.set(null);
    this.isRescheduling.set(false);
    this.slots.set([]);
  }

  /**
   * Como en la web: quien confirma está a gusto con el sitio, así que se le
   * dan las gracias y se le invita a calificarlo, si el negocio tiene enlace
   * de reseñas.
   */
  confirm(appointment: Booking): void {
    this.run(this.bookingsApi.confirm(appointment.id), 'Cita confirmada.', () => {
      if (this.reviewUrl()) {
        this.isThanking.set(true);
      }
    });
  }

  cancel(appointment: Booking): void {
    this.run(this.bookingsApi.cancel(appointment.id), 'Cita cancelada.');
  }

  startReschedule(): void {
    this.isRescheduling.set(true);
    this.rescheduleDate.set(this.today);
    this.loadSlots();
  }

  changeRescheduleDate(event: DatetimeCustomEvent): void {
    const value = event.detail.value;
    const picked = Array.isArray(value) ? value[0] : value;

    if (!picked) {
      return;
    }

    const day = picked.slice(0, 10);

    if (day === this.rescheduleDate()) {
      return;
    }

    this.rescheduleDate.set(day);
    this.loadSlots();
  }

  chooseSlot(slot: AvailabilitySlot): void {
    const appointment = this.selected();

    if (!appointment) {
      return;
    }

    this.run(
      this.bookingsApi.reschedule(appointment.id, {
        date: this.rescheduleDate(),
        startTime: slot.startTime,
      }),
      'Cita reagendada.',
    );
  }

  /**
   * Una calificación alta lleva a Google, que es donde vive la reseña; una
   * baja se queda aquí. En ambos casos la cita no vuelve a preguntar.
   */
  rate(appointment: Booking, stars: number): void {
    this.givenStars.set(stars);
    this.ratedIds.update((ids) => [...ids, appointment.id]);
    this.storage.set(RATED_KEY, JSON.stringify(this.ratedIds()));

    if (stars >= REVIEW_STARS_THRESHOLD && this.reviewUrl()) {
      this.openReviews();
      this.toastMessage.set('Te llevamos a Google para dejar tu reseña.');
      return;
    }

    this.toastMessage.set('Gracias por tu opinión, la tomamos en cuenta.');
  }

  private openReviews(): void {
    const url = this.reviewUrl();

    if (url) {
      window.open(url, '_blank', 'noopener');
    }
  }

  private run(
    request: ReturnType<BookingsApi['confirm']>,
    successMessage: string,
    onDone?: () => void,
  ): void {
    if (this.isWorking()) {
      return;
    }

    this.isWorking.set(true);
    this.errorMessage.set(null);

    request.subscribe({
      next: () => {
        this.isWorking.set(false);
        this.toastMessage.set(successMessage);
        this.closeDetail();
        this.load();
        onDone?.();
      },
      error: (error: unknown) => {
        this.isWorking.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /**
   * El refresco que pide un cambio del negocio: sin esqueleto, y la cita
   * abierta en el detalle pasa a su versión nueva. Si el cliente está en
   * medio de una acción no hace falta: al terminar ya vuelve a pedir la lista.
   */
  private refresh(): void {
    if (this.isWorking()) {
      return;
    }

    this.bookingsApi.list(this.scope()).subscribe({
      next: (appointments) => {
        this.appointments.set(appointments);

        const selected = this.selected();
        const fresh =
          selected && appointments.find((item) => item.id === selected.id);

        if (fresh) {
          this.selected.set(fresh);
        }

        if (this.isRescheduling()) {
          this.loadSlots();
        }
      },
    });
  }

  private load(): void {
    this.isLoading.set(true);

    this.bookingsApi.list(this.scope()).subscribe({
      next: (appointments) => {
        this.appointments.set(appointments);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private loadReviewUrl(): void {
    this.publicApi.get(this.businessContext.slug()).subscribe({
      next: (business) => {
        this.businessContext.remember(business);
        this.reviewUrl.set(business.googleReviewUrl);
        this.businessName.set(business.name);
      },
      error: () => this.reviewUrl.set(null),
    });
  }

  private loadSlots(): void {
    const appointment = this.selected();

    if (!appointment) {
      return;
    }

    this.isLoadingSlots.set(true);

    this.availabilityApi
      .get(this.businessContext.slug(), appointment.resource.id, {
        date: this.rescheduleDate(),
        serviceId: appointment.service.id,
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

  /** Lo calificado se guarda en el teléfono: el backend no lleva reseñas. */
  private readRatedIds(): string[] {
    const raw = this.storage.get(RATED_KEY);

    if (!raw) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(raw);

      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  }
}
