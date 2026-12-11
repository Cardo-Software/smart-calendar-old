import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import type { AppointmentView } from '../../../api/appointments.api';
import type { BarberView } from '../../../api/barbers.api';
import type { ClientView } from '../../../api/clients.api';
import type { ServiceView } from '../../../api/services.api';
import type { PendingBookingDraft } from '../../../core/booking/pending-booking-draft';
import { apiErrorMessage } from '../../../core/http/api-error-message';
import { GetAvailabilityUseCase } from '../../../domain/availability/use-cases';
import { GetBarberUseCase, ListBarbersUseCase } from '../../../domain/barbers/use-cases';
import { CreateAppointmentUseCase } from '../../../domain/appointments/use-cases';
import { AuthRepository } from '../../../domain/auth/auth.repository';
import {
  CreateClientUseCase,
  SearchClientsUseCase,
} from '../../../domain/clients/use-cases';
import { ListServicesUseCase } from '../../../domain/services/use-cases';
import { initials } from '../initials';
import { SkeletonPillsComponent } from '../skeleton';

const PHONE_PATTERN = /^\+?[0-9]{8,15}$/;

/** Convierte un Date de PrimeNG a "YYYY-MM-DD" en hora LOCAL, no UTC. */
function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/** Inverso de toDateString: "YYYY-MM-DD" en hora LOCAL a Date. */
function parseDateString(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);

  return new Date(year, month - 1, day);
}

/** Iniciales de los días, empezando en domingo como el mockup. */
const WEEKDAY_LABELS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

/** Un día del carrusel semanal de fechas. */
interface CalendarDay {
  date: Date;
  key: string;
  weekdayLabel: string;
  dayNumber: number;
  /** Día ya pasado, o de la semana en que el barbero no atiende. */
  disabled: boolean;
}

/** Domingo de la semana a la que pertenece la fecha, a medianoche local. */
function startOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - start.getDay());

  return start;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);

  return next;
}

/**
 * Flujo de agendar: barbero → servicio → fecha → hora, más cliente cuando
 * lo llama el administrador (el cliente agenda para sí mismo, sin elegirlo).
 */
@Component({
  selector: 'app-booking-form',
  imports: [
    FormsModule,
    AutoCompleteModule,
    ButtonModule,
    InputTextModule,
    MessageModule,
    SkeletonPillsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booking-form.html',
})
export class BookingForm implements OnInit {
  /** true: el administrador debe elegir para qué cliente es la cita. */
  readonly requireClientPicker = input(false);

  /** Preselección a restaurar, p. ej. lo que un visitante eligió antes de iniciar sesión. */
  readonly initialSelection = input<PendingBookingDraft | null>(null);

  /** Elegir un barbero fuera del formulario (p. ej. tocar su tarjeta en el catálogo). */
  readonly preselectedBarberId = input<string | null>(null);

  /**
   * Como `preselectedBarberId`, pero además bloquea el combobox: se usa al
   * agendar desde el portafolio de un barbero concreto, donde no tiene
   * sentido dejar elegir a otro.
   */
  readonly lockedBarberId = input<string | null>(null);

  readonly created = output<AppointmentView>();

  /** Se intentó confirmar sin sesión: quien escucha decide qué mostrar. */
  readonly authRequired = output<PendingBookingDraft>();

  /**
   * El barbero elegido cambió, por el motivo que sea (combobox o
   * preselección externa) — para que quien tenga su propia "tarjeta
   * seleccionada" pueda mantenerla sincronizada con el formulario.
   */
  readonly barberSelected = output<string | null>();

  private readonly listBarbersUseCase = inject(ListBarbersUseCase);
  private readonly getBarberUseCase = inject(GetBarberUseCase);
  private readonly listServicesUseCase = inject(ListServicesUseCase);
  private readonly getAvailabilityUseCase = inject(GetAvailabilityUseCase);
  private readonly searchClientsUseCase = inject(SearchClientsUseCase);
  private readonly createClientUseCase = inject(CreateClientUseCase);
  private readonly createAppointmentUseCase = inject(CreateAppointmentUseCase);
  private readonly authRepository = inject(AuthRepository);

  protected readonly barbers = signal<BarberView[]>([]);
  protected readonly services = signal<ServiceView[]>([]);
  protected readonly slots = signal<string[]>([]);
  protected readonly clientSuggestions = signal<ClientView[]>([]);

  protected readonly selectedBarberId = signal<string | null>(null);
  protected readonly selectedServiceId = signal<string | null>(null);
  protected readonly selectedDate = signal<Date>(new Date());
  protected readonly selectedTime = signal<string | null>(null);
  protected readonly selectedClient = signal<ClientView | null>(null);

  /** Días de la semana (0 = domingo … 6 = sábado) en que el barbero elegido NO trabaja. */
  protected readonly disabledWeekdays = signal<number[]>([]);

  protected readonly loadingServices = signal(false);
  protected readonly loadingSlots = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  /** Último texto escrito en el buscador; alimenta el nombre del alta rápida. */
  protected readonly clientSearchTerm = signal('');
  protected readonly creatingClient = signal(false);
  protected readonly newClientPhone = signal('');
  protected readonly creatingClientLoading = signal(false);
  protected readonly newClientPhoneInvalid = computed(() => {
    const phone = this.newClientPhone().trim();
    return phone.length > 0 && !PHONE_PATTERN.test(phone);
  });

  protected readonly today = new Date();
  protected readonly initials = initials;

  /** Domingo de la semana visible en el carrusel de fechas. */
  protected readonly weekStart = signal(startOfWeek(new Date()));

  protected readonly selectedBarber = computed(
    () => this.barbers().find((barber) => barber.id === this.selectedBarberId()) ?? null,
  );

  protected readonly selectedDateKey = computed(() => toDateString(this.selectedDate()));

  protected readonly weekDays = computed<CalendarDay[]>(() => {
    const start = this.weekStart();
    const closedWeekdays = new Set(this.disabledWeekdays());
    const todayKey = toDateString(this.today);

    return Array.from({ length: 7 }, (_unused, offset) => {
      const date = addDays(start, offset);
      const key = toDateString(date);

      return {
        date,
        key,
        weekdayLabel: WEEKDAY_LABELS[date.getDay()],
        dayNumber: date.getDate(),
        // Las claves son "YYYY-MM-DD": comparar como texto ya ordena por fecha.
        disabled: key < todayKey || closedWeekdays.has(date.getDay()),
      };
    });
  });

  /** El jueves siempre cae en el mes al que pertenece la semana mostrada. */
  protected readonly monthLabel = computed(() => {
    const label = addDays(this.weekStart(), 3).toLocaleDateString('es', {
      month: 'long',
      year: 'numeric',
    });

    return label.charAt(0).toUpperCase() + label.slice(1);
  });

  protected readonly canGoToPreviousWeek = computed(
    () => this.weekStart() > startOfWeek(this.today),
  );

  protected readonly canSubmit = computed(() => {
    const hasCore =
      !!this.selectedBarberId() && !!this.selectedServiceId() && !!this.selectedTime();

    return this.requireClientPicker()
      ? hasCore && this.selectedClient() !== null
      : hasCore;
  });

  constructor() {
    this.listBarbersUseCase.execute().subscribe({
      next: (barbers) => this.barbers.set(barbers),
      error: (err: unknown) => this.errorMessage.set(apiErrorMessage(err)),
    });

    // Sólo reacciona a que el padre cambie la preselección (p. ej. tocar otra
    // tarjeta), nunca a que el propio usuario cambie el barbero desde el
    // combobox — por eso selectedBarberId se lee sin suscribirse a él.
    effect(() => {
      const barberId = this.preselectedBarberId() ?? this.lockedBarberId();
      if (!barberId) {
        return;
      }

      const current = untracked(() => this.selectedBarberId());
      if (barberId !== current) {
        this.onBarberChange(barberId);
      }
    });
  }

  ngOnInit(): void {
    // Los inputs de señal se resuelven después del constructor: leerlo ahí
    // siempre veía el valor por defecto (null), nunca lo que el padre pasó.
    const draft = this.initialSelection();
    if (draft) {
      this.applyInitialSelection(draft);
    }
  }

  /** Reconstruye barbero → servicio → hora en cascada a partir de un borrador guardado. */
  private applyInitialSelection(draft: PendingBookingDraft): void {
    const draftDate = parseDateString(draft.date);
    this.selectedDate.set(draftDate);
    this.weekStart.set(startOfWeek(draftDate));
    this.selectedBarberId.set(draft.barberId);
    this.loadDisabledWeekdays(draft.barberId);
    this.loadingServices.set(true);

    this.listServicesUseCase.execute(draft.barberId).subscribe({
      next: (services) => {
        this.services.set(services);
        this.loadingServices.set(false);
        this.selectedServiceId.set(draft.serviceId);
        this.loadingSlots.set(true);

        this.getAvailabilityUseCase
          .execute(draft.barberId, draft.date, draft.serviceId)
          .subscribe({
            next: (availability) => {
              const slots = availability.slots.map((slot) => slot.startTime);
              this.slots.set(slots);
              this.loadingSlots.set(false);

              if (slots.includes(draft.startTime)) {
                this.selectedTime.set(draft.startTime);
              }
            },
            error: (error: unknown) => {
              this.loadingSlots.set(false);
              this.errorMessage.set(apiErrorMessage(error));
            },
          });
      },
      error: (error: unknown) => {
        this.loadingServices.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  onBarberChange(barberId: string | null): void {
    this.selectedBarberId.set(barberId);
    this.barberSelected.emit(barberId);
    this.selectedServiceId.set(null);
    this.services.set([]);
    this.slots.set([]);
    this.selectedTime.set(null);
    this.disabledWeekdays.set([]);

    if (!barberId) {
      return;
    }

    this.loadingServices.set(true);
    this.listServicesUseCase.execute(barberId).subscribe({
      next: (services) => {
        this.services.set(services);
        this.loadingServices.set(false);
      },
      error: (error: unknown) => {
        this.loadingServices.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });

    this.loadDisabledWeekdays(barberId);
  }

  /**
   * El datepicker no debe dejar elegir un día que el barbero no trabaja
   * ningún año: se calcula del horario semanal, no de la disponibilidad
   * puntual (eso ya lo cubre el combo de horas).
   */
  private loadDisabledWeekdays(barberId: string): void {
    this.getBarberUseCase.execute(barberId).subscribe({
      next: (barber) => {
        const workedWeekdays = new Set(barber.schedule.map((entry) => entry.weekday));
        this.disabledWeekdays.set(
          [0, 1, 2, 3, 4, 5, 6].filter((weekday) => !workedWeekdays.has(weekday)),
        );
        this.moveToFirstOpenDay(workedWeekdays);
      },
      error: () => this.disabledWeekdays.set([]),
    });
  }

  /**
   * Con el calendario a la vista, dejar el día elegido en uno que el barbero
   * no atiende sólo mostraría una semana sin horas: la selección se adelanta
   * al primer día abierto contado desde hoy — y desde hoy, no desde la fecha
   * ya elegida, para que cambiar de barbero varias veces no vaya corriendo el
   * calendario una semana más cada vez.
   */
  private moveToFirstOpenDay(workedWeekdays: Set<number>): void {
    const current = this.selectedDate();

    if (workedWeekdays.size === 0 || workedWeekdays.has(current.getDay())) {
      return;
    }

    for (let offset = 0; offset <= 14; offset += 1) {
      const candidate = addDays(this.today, offset);

      if (workedWeekdays.has(candidate.getDay())) {
        this.onDateChange(candidate);
        return;
      }
    }
  }

  onServiceChange(serviceId: string | null): void {
    this.selectedServiceId.set(serviceId);
    this.refreshAvailability();
  }

  onDateChange(date: Date | null): void {
    const nextDate = date ?? new Date();

    this.selectedDate.set(nextDate);
    this.weekStart.set(startOfWeek(nextDate));
    this.refreshAvailability();
  }

  selectDay(day: CalendarDay): void {
    if (!day.disabled) {
      this.onDateChange(day.date);
    }
  }

  previousWeek(): void {
    if (this.canGoToPreviousWeek()) {
      this.weekStart.update((start) => addDays(start, -7));
    }
  }

  nextWeek(): void {
    this.weekStart.update((start) => addDays(start, 7));
  }

  /** "14:30" a "2:30 pm": el mockup muestra las horas en formato de 12 horas. */
  timeLabel(time: string): string {
    const [hour, minute] = time.split(':').map(Number);
    const suffix = hour < 12 ? 'am' : 'pm';
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;

    return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
  }

  private refreshAvailability(): void {
    this.selectedTime.set(null);
    this.slots.set([]);

    const barberId = this.selectedBarberId();
    const serviceId = this.selectedServiceId();

    if (!barberId || !serviceId) {
      return;
    }

    this.loadingSlots.set(true);
    this.errorMessage.set(null);
    const date = toDateString(this.selectedDate());

    this.getAvailabilityUseCase.execute(barberId, date, serviceId).subscribe({
      next: (availability) => {
        this.slots.set(availability.slots.map((slot) => slot.startTime));
        this.loadingSlots.set(false);
      },
      error: (error: unknown) => {
        this.loadingSlots.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  searchClients(term: string): void {
    this.clientSearchTerm.set(term);

    if (!term.trim()) {
      this.clientSuggestions.set([]);
      return;
    }

    this.searchClientsUseCase.execute({ search: term, limit: 10 }).subscribe({
      next: (clients) => this.clientSuggestions.set(clients),
    });
  }

  /**
   * Alta rápida de cliente sin salir del flujo de agendar. Se ofrece cuando
   * la búsqueda no encuentra a quien se está buscando; antes de esto, escribir
   * un nombre sin seleccionar una sugerencia dejaba el formulario en un
   * estado inválido sin ninguna salida.
   */
  startCreatingClient(): void {
    this.creatingClient.set(true);
    this.newClientPhone.set('');
  }

  cancelCreatingClient(): void {
    this.creatingClient.set(false);
  }

  submitNewClient(): void {
    const name = this.clientSearchTerm().trim();
    const phone = this.newClientPhone().trim();

    if (!name || !PHONE_PATTERN.test(phone) || this.creatingClientLoading()) {
      return;
    }

    this.creatingClientLoading.set(true);
    this.errorMessage.set(null);

    this.createClientUseCase.execute({ name, phone }).subscribe({
      next: (client) => {
        this.creatingClientLoading.set(false);
        this.creatingClient.set(false);
        this.selectedClient.set(client);
        this.clientSuggestions.set([]);
      },
      error: (error: unknown) => {
        this.creatingClientLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  submit(): void {
    if (!this.canSubmit() || this.submitting()) {
      return;
    }

    if (!this.authRepository.isAuthenticated()) {
      this.authRequired.emit({
        barberId: this.selectedBarberId()!,
        serviceId: this.selectedServiceId()!,
        date: toDateString(this.selectedDate()),
        startTime: this.selectedTime()!,
      });
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.createAppointmentUseCase
      .execute({
        barberId: this.selectedBarberId()!,
        serviceId: this.selectedServiceId()!,
        date: toDateString(this.selectedDate()),
        startTime: this.selectedTime()!,
        clientId: this.requireClientPicker() ? this.selectedClient()?.id : undefined,
      })
      .subscribe({
        next: (appointment) => {
          this.submitting.set(false);
          this.created.emit(appointment);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }
}
