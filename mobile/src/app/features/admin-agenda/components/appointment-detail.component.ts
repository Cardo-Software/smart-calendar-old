import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonHeader,
  IonIcon,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import type {
  DatetimeCustomEvent,
  SelectCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  calendarOutline,
  checkmarkDoneOutline,
  checkmarkOutline,
  closeOutline,
  mailOutline,
  personOutline,
} from 'ionicons/icons';

import { AgendaApi } from '../../../api/agenda.api';
import { apiErrorMessage } from '../../../api/api-error.types';
import { AvailabilityApi } from '../../../api/availability.api';
import type { AvailabilitySlot } from '../../../api/availability.types';
import type { Booking } from '../../../api/bookings.types';
import type { Resource } from '../../../api/resources.types';
import { ServicesApi } from '../../../api/services.api';
import type { Service } from '../../../api/services.types';
import { SlotPickerComponent } from '../../../shared/components/slot-picker.component';
import { StatusTagComponent } from '../../../shared/components/status-tag.component';
import {
  formatLongDate,
  today as todayDate,
} from '../../../shared/utils/calendar-day';
import { formatPrice } from '../../../shared/utils/money';
import { SessionService } from '../../../core/services/session.service';

/**
 * Una reserva abierta desde la agenda, con todo lo que el mostrador hace con
 * ella: confirmarla, cancelarla, pedirle al cliente que conteste, reagendarla
 * y —cuando el día ya pasó— cerrarla como atendida o dejar constancia de que
 * no se presentó.
 *
 * Reagendar vive aquí dentro porque arrastra estado propio —recurso,
 * servicio, día y horas libres— que la agenda no necesita para nada; cuando
 * algo cambia de verdad, avisa y ella recarga el día.
 */
@Component({
  selector: 'app-appointment-detail',
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonDatetime,
    IonHeader,
    IonIcon,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToolbar,
    SlotPickerComponent,
    StatusTagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appointment-detail.component.html',
  styleUrls: ['./appointment-detail.component.scss'],
})
export class AppointmentDetailComponent {
  private readonly agendaApi = inject(AgendaApi);
  private readonly availabilityApi = inject(AvailabilityApi);
  private readonly session = inject(SessionService);
  private readonly servicesApi = inject(ServicesApi);

  readonly appointment = input.required<Booking>();
  /** Los de la casa, para poder pasarle la reserva a otro. */
  readonly barbers = input.required<Resource[]>();

  /** Cambió algo y hay que recargar el día; lleva el aviso que se enseña. */
  readonly done = output<string>();
  /** Se avisó al cliente, pero la cita sigue igual: sólo el aviso. */
  readonly notified = output<string>();
  readonly clientRequested = output<string>();
  readonly closed = output<void>();

  readonly isWorking = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly isRescheduling = signal(false);
  readonly rescheduleDate = signal('');
  readonly barberId = signal<string | null>(null);
  readonly serviceId = signal<string | null>(null);
  readonly services = signal<Service[]>([]);
  readonly slots = signal<AvailabilitySlot[]>([]);
  readonly isLoadingSlots = signal(false);

  readonly readableDate = computed(() => formatLongDate(this.appointment().date));

  /** El costo congelado llega en pesos; se enseña como importe. */
  readonly formatPrice = formatPrice;

  /** Sobre lo ya cerrado no se actúa: sólo lo vivo admite cambios. */
  readonly isActive = computed(() => {
    const status = this.appointment().status;

    return status === 'PENDING' || status === 'CONFIRMED';
  });

  /**
   * Cerrar una reserva es cosa del día en que toca o después: decir que el
   * cliente no vino cuando su cita aún no ha llegado sería adivinar.
   */
  readonly canClose = computed(
    () => this.isActive() && this.appointment().date <= todayDate(),
  );


  constructor() {
    addIcons({
      alertCircleOutline,
      calendarOutline,
      checkmarkDoneOutline,
      checkmarkOutline,
      closeOutline,
      mailOutline,
      personOutline,
    });
  }

  close(): void {
    this.closed.emit();
  }

  openClient(): void {
    this.clientRequested.emit(this.appointment().client.id);
  }

  confirm(): void {
    this.run(
      this.agendaApi.confirm(this.appointment().id),
      'Cita confirmada.',
    );
  }

  cancel(): void {
    this.run(this.agendaApi.cancel(this.appointment().id), 'Cita cancelada.');
  }

  /** Vino y se le atendió: la reserva se cierra en positivo. */
  complete(): void {
    this.run(
      this.agendaApi.complete(this.appointment().id),
      'Cita marcada como atendida.',
    );
  }

  /** No vino. Queda constancia, que es justo para lo que sirve el estado. */
  noShow(): void {
    this.run(
      this.agendaApi.noShow(this.appointment().id),
      'Cita marcada como no asistida.',
    );
  }

  /**
   * Manda el correo y deja la cita como está: el estado sólo cambia cuando el
   * cliente responde, así que no se cierra ni se recarga nada.
   */
  requestConfirmation(): void {
    if (this.isWorking()) {
      return;
    }

    const appointment = this.appointment();

    this.isWorking.set(true);
    this.errorMessage.set(null);

    this.agendaApi.requestConfirmation(appointment.id).subscribe({
      next: () => {
        this.isWorking.set(false);
        this.notified.emit(
          `${appointment.client.name} recibió la solicitud por correo.`,
        );
      },
      error: (error: unknown) => {
        this.isWorking.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  startReschedule(): void {
    const appointment = this.appointment();

    this.isRescheduling.set(true);
    this.rescheduleDate.set(appointment.date);
    this.barberId.set(appointment.resource.id);
    this.serviceId.set(appointment.service.id);
    this.services.set([]);
    this.slots.set([]);
    this.loadServices();
    this.loadSlots();
  }

  changeDate(event: DatetimeCustomEvent): void {
    const value = event.detail.value;
    const picked = Array.isArray(value) ? value[0] : value;
    const day = picked?.slice(0, 10);

    if (!day || day === this.rescheduleDate()) {
      return;
    }

    this.rescheduleDate.set(day);
    this.loadSlots();
  }

  /**
   * Cambiar de recurso arrastra el servicio: el catálogo es del negocio, pero
   * cada recurso ofrece sólo una parte, y el de la reserva puede no estar
   * entre los suyos. Se deja el mismo si lo da, y si no el primero que tenga,
   * para no dejar el paso a medias.
   */
  changeBarber(event: SelectCustomEvent<string>): void {
    const barberId = event.detail.value;

    if (!barberId || barberId === this.barberId()) {
      return;
    }

    this.barberId.set(barberId);
    this.serviceId.set(null);
    this.services.set([]);
    this.slots.set([]);
    this.loadServices();
  }

  changeService(event: SelectCustomEvent<string>): void {
    const serviceId = event.detail.value;

    if (!serviceId || serviceId === this.serviceId()) {
      return;
    }

    this.serviceId.set(serviceId);
    this.loadSlots();
  }

  chooseSlot(slot: AvailabilitySlot): void {
    const appointment = this.appointment();
    const barberId = this.barberId();
    const serviceId = this.serviceId();

    if (!barberId || !serviceId) {
      return;
    }

    this.run(
      this.agendaApi.reschedule(appointment.id, {
        date: this.rescheduleDate(),
        startTime: slot.startTime,
        // Sólo lo que de verdad cambia: el recurso y el servicio son
        // opcionales y mandarlos iguales no dice nada.
        ...(barberId === appointment.resource.id
          ? {}
          : { resourceId: barberId }),
        ...(serviceId === appointment.service.id ? {} : { serviceId }),
      }),
      'Cita reagendada.',
    );
  }

  private run(
    request: ReturnType<AgendaApi['confirm']>,
    successMessage: string,
  ): void {
    if (this.isWorking()) {
      return;
    }

    this.isWorking.set(true);
    this.errorMessage.set(null);

    request.subscribe({
      next: () => {
        this.isWorking.set(false);
        this.done.emit(successMessage);
      },
      error: (error: unknown) => {
        this.isWorking.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private loadServices(): void {
    const barberId = this.barberId();

    if (!barberId) {
      return;
    }

    // El catálogo es del negocio; lo que vale aquí es el trozo que este
    // recurso ofrece, que es lo único que el backend aceptará al reagendar.
    this.servicesApi.list().subscribe({
      next: (catalogue) => {
        const offered = catalogue.filter((service) =>
          service.resourceIds.includes(barberId),
        );
        this.services.set(offered);

        if (offered.some((service) => service.id === this.serviceId())) {
          return;
        }

        const equivalent =
          offered.find(
            (service) => service.name === this.appointment().service.name,
          ) ?? offered[0];

        this.serviceId.set(equivalent?.id ?? null);
        this.loadSlots();
      },
      error: (error: unknown) => this.errorMessage.set(apiErrorMessage(error)),
    });
  }

  private loadSlots(): void {
    const barberId = this.barberId();
    const serviceId = this.serviceId();

    if (!barberId || !serviceId) {
      return;
    }

    this.isLoadingSlots.set(true);

    this.availabilityApi
      .get(this.session.business()?.slug ?? '', barberId, {
        date: this.rescheduleDate(),
        serviceId,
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
}
