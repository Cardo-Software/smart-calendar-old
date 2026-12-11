import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import type { AppointmentView } from '../../../api/appointments.api';
import type { BarberView } from '../../../api/barbers.api';
import type { ServiceView } from '../../../api/services.api';
import { apiErrorMessage } from '../../../core/http/api-error-message';
import {
  CancelAppointmentUseCase,
  ConfirmAppointmentUseCase,
  ListDayAppointmentsUseCase,
  RequestConfirmationUseCase,
  RescheduleAppointmentUseCase,
} from '../../../domain/appointments/use-cases';
import { GetAvailabilityUseCase } from '../../../domain/availability/use-cases';
import { ListBarbersUseCase } from '../../../domain/barbers/use-cases';
import { ListServicesUseCase } from '../../../domain/services/use-cases';
import { BookingForm } from '../../shared/booking-form/booking-form';
import {
  appointmentStatusLabel,
  appointmentStatusSeverity,
} from '../../shared/appointment-status';
import { SkeletonLinesComponent } from '../../shared/skeleton';

/** Píxeles por hora en el cronograma; controla qué tan "alta" se ve cada cita. */
const PX_PER_HOUR = 80;
const PX_PER_MIN = PX_PER_HOUR / 60;
/** Ventana por defecto cuando el día no tiene citas todavía. */
const DEFAULT_START_HOUR = 8;
const DEFAULT_END_HOUR = 20;

function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

interface TimelineAppointment extends AppointmentView {
  topPx: number;
  heightPx: number;
}

interface BarberColumn {
  barber: BarberView;
  appointments: TimelineAppointment[];
}

@Component({
  selector: 'app-agenda',
  imports: [
    FormsModule,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    SelectModule,
    TagModule,
    BookingForm,
    SkeletonLinesComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agenda.html',
})
export class Agenda {
  private readonly listDayAppointmentsUseCase = inject(ListDayAppointmentsUseCase);
  private readonly confirmAppointmentUseCase = inject(ConfirmAppointmentUseCase);
  private readonly cancelAppointmentUseCase = inject(CancelAppointmentUseCase);
  private readonly requestConfirmationUseCase = inject(RequestConfirmationUseCase);
  private readonly rescheduleAppointmentUseCase = inject(RescheduleAppointmentUseCase);
  private readonly getAvailabilityUseCase = inject(GetAvailabilityUseCase);
  private readonly listBarbersUseCase = inject(ListBarbersUseCase);
  private readonly listServicesUseCase = inject(ListServicesUseCase);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);

  protected readonly selectedDate = signal<Date>(new Date());
  protected readonly selectedBarberId = signal<string | null>(null);
  protected readonly barbers = signal<BarberView[]>([]);
  protected readonly appointments = signal<AppointmentView[]>([]);
  protected readonly loading = signal(true);
  protected readonly newAppointmentDialogVisible = signal(false);
  protected readonly selectedAppointment = signal<AppointmentView | null>(null);
  protected readonly requestingConfirmation = signal(false);
  private readonly now = signal(new Date());

  protected readonly rescheduleDialogVisible = signal(false);
  protected readonly rescheduleDate = signal<Date>(new Date());
  protected readonly rescheduleSlots = signal<string[]>([]);
  protected readonly rescheduleTime = signal<string | null>(null);
  protected readonly reschedulingLoading = signal(false);
  /** Barbero que atenderá: por defecto el de la cita, cambiable desde el diálogo. */
  protected readonly rescheduleBarberId = signal<string | null>(null);
  protected readonly rescheduleServices = signal<ServiceView[]>([]);
  protected readonly rescheduleServicesLoading = signal(false);
  protected readonly rescheduleServiceId = signal<string | null>(null);
  private appointmentBeingRescheduled: AppointmentView | null = null;

  protected readonly appointmentStatusLabel = appointmentStatusLabel;
  protected readonly appointmentStatusSeverity = appointmentStatusSeverity;
  protected readonly initials = initials;

  protected readonly isToday = computed(
    () => toDateString(this.selectedDate()) === toDateString(this.now()),
  );

  protected readonly formattedSelectedDate = computed(() => {
    const formatted = new Intl.DateTimeFormat('es-CL', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(this.selectedDate());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  });

  protected readonly totalCount = computed(
    () => this.appointments().filter((a) => a.status !== 'CANCELLED').length,
  );
  protected readonly confirmedCount = computed(
    () => this.appointments().filter((a) => a.status === 'CONFIRMED').length,
  );
  protected readonly pendingCount = computed(
    () => this.appointments().filter((a) => a.status === 'PENDING').length,
  );

  private readonly timeRange = computed(() => {
    let minMinutes = DEFAULT_START_HOUR * 60;
    let maxMinutes = DEFAULT_END_HOUR * 60;

    for (const appointment of this.appointments()) {
      minMinutes = Math.min(minMinutes, parseTimeToMinutes(appointment.startTime));
      maxMinutes = Math.max(maxMinutes, parseTimeToMinutes(appointment.endTime));
    }

    const startHour = Math.max(0, Math.floor(minMinutes / 60));
    const endHour = Math.min(24, Math.ceil(maxMinutes / 60));

    return { startHour, endHour, startMinutes: startHour * 60, endMinutes: endHour * 60 };
  });

  protected readonly timelineHeight = computed(
    () => (this.timeRange().endHour - this.timeRange().startHour) * PX_PER_HOUR,
  );

  protected readonly hourMarks = computed(() => {
    const { startHour, endHour } = this.timeRange();
    const marks: { label: string; topPx: number }[] = [];
    for (let hour = startHour; hour <= endHour; hour++) {
      marks.push({ label: `${pad2(hour)}:00`, topPx: (hour - startHour) * PX_PER_HOUR });
    }
    return marks;
  });

  protected readonly nowIndicator = computed(() => {
    if (!this.isToday()) {
      return null;
    }

    const current = this.now();
    const minutes = current.getHours() * 60 + current.getMinutes();
    const { startMinutes, endMinutes } = this.timeRange();

    if (minutes < startMinutes || minutes > endMinutes) {
      return null;
    }

    return {
      topPx: (minutes - startMinutes) * PX_PER_MIN,
      label: `${pad2(current.getHours())}:${pad2(current.getMinutes())}`,
    };
  });

  protected readonly barberColumns = computed<BarberColumn[]>(() => {
    const filterId = this.selectedBarberId();
    const list = filterId ? this.barbers().filter((b) => b.id === filterId) : this.barbers();
    const { startMinutes } = this.timeRange();

    return list.map((barber) => ({
      barber,
      appointments: this.appointments()
        .filter((a) => a.barber.id === barber.id)
        .map((a): TimelineAppointment => {
          const start = parseTimeToMinutes(a.startTime);
          const end = parseTimeToMinutes(a.endTime);
          return {
            ...a,
            topPx: (start - startMinutes) * PX_PER_MIN,
            heightPx: Math.max((end - start) * PX_PER_MIN, 30),
          };
        })
        .sort((a, b) => a.topPx - b.topPx),
    }));
  });

  constructor() {
    this.listBarbersUseCase.execute().subscribe({ next: (b) => this.barbers.set(b) });
    this.load();
    setInterval(() => this.now.set(new Date()), 60_000);
  }

  onDateChange(date: Date | null): void {
    this.selectedDate.set(date ?? new Date());
    this.selectedAppointment.set(null);
    this.load();
  }

  shiftDate(deltaDays: number): void {
    const next = new Date(this.selectedDate());
    next.setDate(next.getDate() + deltaDays);
    this.onDateChange(next);
  }

  goToToday(): void {
    this.onDateChange(new Date());
  }

  onBarberFilterChange(barberId: string | null): void {
    this.selectedBarberId.set(barberId);
    this.load();
  }

  selectAppointment(appointment: AppointmentView): void {
    this.selectedAppointment.set(appointment);
  }

  closeDetail(): void {
    this.selectedAppointment.set(null);
  }

  private load(): void {
    this.loading.set(true);
    const date = toDateString(this.selectedDate());
    const barberId = this.selectedBarberId() ?? undefined;

    this.listDayAppointmentsUseCase.execute(date, barberId).subscribe({
      next: (appointments) => {
        this.appointments.set(appointments);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar la agenda',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  onAppointmentCreated(): void {
    this.newAppointmentDialogVisible.set(false);
    this.messageService.add({ severity: 'success', summary: 'Cita agendada' });
    this.load();
  }

  confirmAppointment(appointment: AppointmentView): void {
    this.confirmAppointmentUseCase.execute(appointment.id).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Cita confirmada' });
        this.selectedAppointment.set(null);
        this.load();
      },
      error: (error: unknown) => {
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo confirmar',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  /**
   * Manda el correo y deja la cita como está: el estado sólo cambia cuando el
   * cliente responde, así que el panel no se cierra ni se recarga el día.
   */
  requestConfirmation(appointment: AppointmentView): void {
    if (this.requestingConfirmation()) {
      return;
    }

    this.requestingConfirmation.set(true);

    this.requestConfirmationUseCase.execute(appointment.id).subscribe({
      next: () => {
        this.requestingConfirmation.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Correo enviado',
          detail: `${appointment.client.name} recibió la solicitud de confirmación.`,
        });
      },
      error: (error: unknown) => {
        this.requestingConfirmation.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo enviar el correo',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  confirmCancel(appointment: AppointmentView): void {
    this.confirmationService.confirm({
      header: 'Cancelar cita',
      message: `¿Cancelar la cita de ${appointment.client.name} a las ${appointment.startTime}?`,
      acceptLabel: 'Sí, cancelar',
      rejectLabel: 'No',
      acceptButtonProps: { severity: 'danger' },
      accept: () => this.cancelAppointment(appointment.id),
    });
  }

  private cancelAppointment(appointmentId: string): void {
    this.cancelAppointmentUseCase.execute(appointmentId).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Cita cancelada' });
        this.selectedAppointment.set(null);
        this.load();
      },
      error: (error: unknown) => {
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cancelar',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  openRescheduleDialog(appointment: AppointmentView): void {
    this.appointmentBeingRescheduled = appointment;
    this.rescheduleDate.set(new Date());
    this.rescheduleTime.set(null);
    this.rescheduleSlots.set([]);
    this.rescheduleBarberId.set(appointment.barber.id);
    this.rescheduleServiceId.set(appointment.service.id);
    this.rescheduleServices.set([]);
    this.rescheduleDialogVisible.set(true);
    this.loadRescheduleServices();
    this.loadRescheduleSlots();
  }

  onRescheduleDateChange(date: Date | null): void {
    this.rescheduleDate.set(date ?? new Date());
    this.loadRescheduleSlots();
  }

  /**
   * Cambiar de barbero arrastra el servicio: cada uno tiene los suyos, así
   * que el de la cita no existe para el nuevo. Se elige el del mismo nombre
   * si lo ofrece, y si no el primero, para no dejar el diálogo a medias.
   */
  onRescheduleBarberChange(barberId: string): void {
    if (barberId === this.rescheduleBarberId()) {
      return;
    }

    this.rescheduleBarberId.set(barberId);
    this.rescheduleServiceId.set(null);
    this.rescheduleServices.set([]);
    this.rescheduleSlots.set([]);
    this.rescheduleTime.set(null);
    this.loadRescheduleServices();
  }

  onRescheduleServiceChange(serviceId: string): void {
    this.rescheduleServiceId.set(serviceId);
    this.loadRescheduleSlots();
  }

  private loadRescheduleServices(): void {
    const appointment = this.appointmentBeingRescheduled;
    const barberId = this.rescheduleBarberId();

    if (!appointment || !barberId) {
      return;
    }

    this.rescheduleServicesLoading.set(true);

    this.listServicesUseCase.execute(barberId).subscribe({
      next: (services) => {
        this.rescheduleServicesLoading.set(false);
        this.rescheduleServices.set(services);

        if (services.some((service) => service.id === this.rescheduleServiceId())) {
          return;
        }

        const equivalent =
          services.find((service) => service.name === appointment.service.name) ??
          services[0];

        this.rescheduleServiceId.set(equivalent?.id ?? null);
        this.loadRescheduleSlots();
      },
      error: (error: unknown) => {
        this.rescheduleServicesLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudieron cargar los servicios',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  private loadRescheduleSlots(): void {
    const barberId = this.rescheduleBarberId();
    const serviceId = this.rescheduleServiceId();

    if (!this.appointmentBeingRescheduled || !barberId || !serviceId) {
      return;
    }

    this.reschedulingLoading.set(true);
    this.rescheduleTime.set(null);
    const date = toDateString(this.rescheduleDate());

    this.getAvailabilityUseCase
      .execute(barberId, date, serviceId)
      .subscribe({
        next: (availability) => {
          this.rescheduleSlots.set(availability.slots.map((s) => s.startTime));
          this.reschedulingLoading.set(false);
        },
        error: (error: unknown) => {
          this.reschedulingLoading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo cargar disponibilidad',
            detail: apiErrorMessage(error),
          });
        },
      });
  }

  submitReschedule(): void {
    const appointment = this.appointmentBeingRescheduled;
    const time = this.rescheduleTime();
    const barberId = this.rescheduleBarberId();
    const serviceId = this.rescheduleServiceId();

    if (!appointment || !time || !barberId || !serviceId) {
      return;
    }

    this.rescheduleAppointmentUseCase
      .execute(appointment.id, {
        date: toDateString(this.rescheduleDate()),
        startTime: time,
        // Sólo lo que de verdad cambia: mandar el barbero de siempre haría
        // que el backend pidiera permiso de administrador sin motivo.
        ...(barberId === appointment.barber.id ? {} : { barberId }),
        ...(serviceId === appointment.service.id ? {} : { serviceId }),
      })
      .subscribe({
        next: () => {
          this.rescheduleDialogVisible.set(false);
          this.selectedAppointment.set(null);
          this.messageService.add({ severity: 'success', summary: 'Cita reagendada' });
          this.load();
        },
        error: (error: unknown) => {
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo reagendar',
            detail: apiErrorMessage(error),
          });
        },
      });
  }
}
