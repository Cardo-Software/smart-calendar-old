import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TagModule } from 'primeng/tag';

import type {
  AppointmentView,
  MyAppointmentsScope,
} from '../../../api/appointments.api';
import { apiErrorMessage } from '../../../core/http/api-error-message';
import {
  CancelAppointmentUseCase,
  ConfirmAppointmentUseCase,
  ListMyAppointmentsUseCase,
  RescheduleAppointmentUseCase,
} from '../../../domain/appointments/use-cases';
import type { PendingBookingDraft } from '../../../core/booking/pending-booking-draft';
import { PendingBookingStorageService } from '../../../core/booking/pending-booking-storage.service';
import { GetAvailabilityUseCase } from '../../../domain/availability/use-cases';
import { GetBarberUseCase } from '../../../domain/barbers/use-cases';
import { GetBusinessProfileUseCase } from '../../../domain/business/use-cases';
import { BookingForm } from '../../shared/booking-form/booking-form';
import {
  appointmentStatusLabel,
  appointmentStatusSeverity,
} from '../../shared/appointment-status';
import { SkeletonRowsComponent } from '../../shared/skeleton';

interface ScopeOption {
  label: string;
  value: MyAppointmentsScope;
}

const SCOPE_OPTIONS: ScopeOption[] = [
  { label: 'Próximas', value: 'upcoming' },
  { label: 'Pasadas', value: 'past' },
  { label: 'Todas', value: 'all' },
];

const RATED_APPOINTMENTS_KEY = 'rated-appointments';

function readRatedAppointmentIds(): Set<string> {
  try {
    const raw = localStorage.getItem(RATED_APPOINTMENTS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function markAppointmentRated(appointmentId: string): void {
  try {
    const ids = readRatedAppointmentIds();
    ids.add(appointmentId);
    localStorage.setItem(RATED_APPOINTMENTS_KEY, JSON.stringify([...ids]));
  } catch {
    // localStorage no disponible (modo privado, etc.): no bloquea la app.
  }
}

function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

@Component({
  selector: 'app-my-appointments',
  imports: [
    FormsModule,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    SelectModule,
    SelectButtonModule,
    TagModule,
    BookingForm,
    SkeletonRowsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-appointments.html',
})
export class MyAppointments {
  private readonly listMyAppointmentsUseCase = inject(ListMyAppointmentsUseCase);
  private readonly confirmAppointmentUseCase = inject(ConfirmAppointmentUseCase);
  private readonly cancelAppointmentUseCase = inject(CancelAppointmentUseCase);
  private readonly rescheduleAppointmentUseCase = inject(RescheduleAppointmentUseCase);
  private readonly getAvailabilityUseCase = inject(GetAvailabilityUseCase);
  private readonly getBarberUseCase = inject(GetBarberUseCase);
  private readonly getBusinessProfileUseCase = inject(GetBusinessProfileUseCase);
  private readonly pendingBookingStorage = inject(PendingBookingStorageService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly route = inject(ActivatedRoute);

  protected readonly scopeOptions = SCOPE_OPTIONS;
  protected readonly scope = signal<MyAppointmentsScope>('upcoming');
  protected readonly appointments = signal<AppointmentView[]>([]);
  protected readonly loading = signal(true);
  protected readonly bookingDialogVisible = signal(false);

  // Si venía de la landing pública sin cuenta, retoma lo que ya había
  // elegido en vez de hacerlo empezar de cero tras iniciar sesión.
  protected readonly pendingBookingDraft = signal<PendingBookingDraft | null>(null);

  // Detalle en un diálogo flotante: se abre sobre la lista en vez de navegar
  // a otra ruta, para que "volver" sea simplemente cerrarlo.
  protected readonly selectedAppointment = signal<AppointmentView | null>(null);

  protected readonly rescheduleDialogVisible = signal(false);
  protected readonly rescheduleDate = signal<Date>(new Date());
  protected readonly rescheduleSlots = signal<string[]>([]);
  protected readonly rescheduleTime = signal<string | null>(null);
  protected readonly reschedulingLoading = signal(false);
  protected readonly rescheduleDisabledWeekdays = signal<number[]>([]);

  protected readonly appointmentStatusLabel = appointmentStatusLabel;
  protected readonly appointmentStatusSeverity = appointmentStatusSeverity;
  protected readonly today = new Date();

  // Pedir reseña de Google después de una cita ya cumplida: se ofrece una
  // sola vez por cita (recordado en este navegador) y sólo si el negocio
  // configuró su link de reseñas.
  protected readonly googleReviewUrl = signal<string | null>(null);
  protected readonly ratedAppointmentIds = signal<Set<string>>(readRatedAppointmentIds());
  protected readonly selectedStars = signal(0);

  constructor() {
    this.load();
    this.getBusinessProfileUseCase.execute().subscribe({
      next: (profile) => this.googleReviewUrl.set(profile.googleReviewUrl),
      error: () => this.googleReviewUrl.set(null),
    });

    const draft = this.pendingBookingStorage.takeAndClear();
    if (draft) {
      this.pendingBookingDraft.set(draft);
      this.bookingDialogVisible.set(true);
    } else if (this.route.snapshot.queryParamMap.has('agendar')) {
      // Entrada directa desde el botón de la pantalla de inicio: abre el
      // diálogo sin obligar a buscarlo en la cabecera.
      this.bookingDialogVisible.set(true);
    }
  }

  canReview(appointment: AppointmentView): boolean {
    if (appointment.status !== 'CONFIRMED') {
      return false;
    }
    if (this.ratedAppointmentIds().has(appointment.id)) {
      return false;
    }
    return new Date(`${appointment.date}T${appointment.endTime}`) < new Date();
  }

  rateAppointment(appointment: AppointmentView, stars: number): void {
    this.selectedStars.set(stars);
    markAppointmentRated(appointment.id);
    this.ratedAppointmentIds.update((ids) => new Set(ids).add(appointment.id));

    const reviewUrl = this.googleReviewUrl();
    if (stars >= 4 && reviewUrl) {
      window.open(reviewUrl, '_blank', 'noopener');
      this.messageService.add({
        severity: 'success',
        summary: '¡Gracias!',
        detail: 'Te llevamos a Google para dejar tu reseña.',
      });
    } else {
      this.messageService.add({
        severity: 'info',
        summary: 'Gracias por tu opinión',
        detail: 'La tomamos en cuenta para mejorar.',
      });
    }
  }

  onScopeChange(scope: MyAppointmentsScope): void {
    this.scope.set(scope);
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.listMyAppointmentsUseCase.execute(this.scope()).subscribe({
      next: (appointments) => {
        this.appointments.set(appointments);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudieron cargar tus citas',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  onAppointmentCreated(): void {
    this.bookingDialogVisible.set(false);
    this.messageService.add({ severity: 'success', summary: 'Cita agendada' });
    this.load();
  }

  openDetail(appointment: AppointmentView): void {
    this.selectedStars.set(0);
    this.selectedAppointment.set(appointment);
  }

  closeDetail(): void {
    this.selectedAppointment.set(null);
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

  confirmCancel(appointment: AppointmentView): void {
    this.confirmationService.confirm({
      header: 'Cancelar cita',
      message: '¿Seguro que quieres cancelar esta cita?',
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
    this.rescheduleDate.set(new Date());
    this.rescheduleTime.set(null);
    this.rescheduleSlots.set([]);
    this.rescheduleDisabledWeekdays.set([]);
    this.rescheduleDialogVisible.set(true);
    this.loadRescheduleSlots(appointment);

    this.getBarberUseCase.execute(appointment.barber.id).subscribe({
      next: (barber) => {
        const workedWeekdays = new Set(barber.schedule.map((entry) => entry.weekday));
        this.rescheduleDisabledWeekdays.set(
          [0, 1, 2, 3, 4, 5, 6].filter((weekday) => !workedWeekdays.has(weekday)),
        );
      },
      error: () => this.rescheduleDisabledWeekdays.set([]),
    });
  }

  onRescheduleDateChange(date: Date | null): void {
    this.rescheduleDate.set(date ?? new Date());
    const appointment = this.selectedAppointment();
    if (appointment) {
      this.loadRescheduleSlots(appointment);
    }
  }

  private loadRescheduleSlots(appointment: AppointmentView): void {
    this.reschedulingLoading.set(true);
    this.rescheduleTime.set(null);
    const date = toDateString(this.rescheduleDate());

    this.getAvailabilityUseCase
      .execute(appointment.barber.id, date, appointment.service.id)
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
    const appointment = this.selectedAppointment();
    const time = this.rescheduleTime();

    if (!appointment || !time) {
      return;
    }

    this.rescheduleAppointmentUseCase
      .execute(appointment.id, {
        date: toDateString(this.rescheduleDate()),
        startTime: time,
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
