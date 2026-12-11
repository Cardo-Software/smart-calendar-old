import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { AutoCompleteModule, type AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';

import { type ApiError } from '../../../common/api-error';
import { KIND_LABELS, errorMessage } from '../../../common/labels';
import {
  capitalize,
  formatDateTime,
  formatLongDate,
  formatTime,
  today,
} from '../../../common/dates';
import type { AvailabilitySlot } from '../../../core/domain/bookings/bookings.models';
import type { PublicResource, PublicService } from '../../../core/domain/business/business.models';
import type { VerticalPreset } from '../../../core/domain/business/vertical.presets';
import type { Client } from '../../../core/domain/clients/clients.models';
import type {
  PublicFloorPlan,
  PublicFloorTable,
} from '../../../core/domain/resources/floor-plans.models';
import { ClientsService } from '../../../data/clients/clients.service';
import { PublicBusinessService } from '../../../data/public/public-business.service';
import { AvatarInitials } from '../atoms';
import { TimeSlotGrid, WeekStrip } from '../molecules';
import { bookingSteps, type BookingStep } from './booking-steps';
import { FloorPlanCanvas, type CanvasTable, type PlanTableTone } from './floor-plan-canvas';

const TABLE_TONE: Record<PublicFloorTable['status'], PlanTableTone> = {
  FREE: 'free',
  UNAVAILABLE: 'busy',
  TOO_SMALL: 'small',
};

/**
 * "Elige por mí": la mesa libre más chica donde caben, para no gastar una
 * grande en una pareja; si empatan, la primera por nombre.
 */
export function pickBestTable(tables: readonly PublicFloorTable[]): PublicFloorTable | null {
  return (
    tables
      .filter((table) => table.status === 'FREE')
      .sort(
        (a, b) =>
          (a.capacity ?? Number.MAX_SAFE_INTEGER) - (b.capacity ?? Number.MAX_SAFE_INTEGER) ||
          a.name.localeCompare(b.name, 'es', { numeric: true }),
      )[0] ?? null
  );
}

/** Lo que el formulario entrega a quien lo aloja; la reserva la crea el padre. */
export interface BookingSelection {
  resourceId: string;
  serviceId: string;
  date: string;
  startTime: string;
  partySize?: number;
  notes?: string | null;
  clientId?: string;
}

export interface BookingFormPreset {
  resourceId?: string | null;
  serviceId?: string | null;
  date?: string | null;
  startTime?: string | null;
  partySize?: number | null;
}

/** El id de la única opción, si sólo hay una: entonces queda elegida sola. */
function onlyId(options: readonly { id: string }[]): string | null {
  return options.length === 1 ? options[0].id : null;
}

/**
 * Flujo de reserva: [personas] → servicio → recurso → fecha → hora, más el
 * cliente cuando lo usa el mostrador. Primero el servicio: el cliente sabe a
 * qué viene, y después sólo ve a quien lo ofrece. La disponibilidad se lee del endpoint
 * público por slug, que es el mismo para visitantes y para el negocio.
 *
 * Dos presentaciones del mismo estado:
 *   - `stepped` (reserva pública): asistente con una pregunta por pantalla.
 *   - por defecto: todas las secciones a la vez, que es lo que le sirve al
 *     mostrador y a los diálogos de reagendar, donde sobra la guía.
 */
@Component({
  selector: 'app-booking-form',
  imports: [
    CurrencyPipe,
    NgTemplateOutlet,
    FormsModule,
    AutoCompleteModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    TextareaModule,
    AvatarInitials,
    WeekStrip,
    TimeSlotGrid,
    FloorPlanCanvas,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booking-form.html',
})
export class BookingForm {
  readonly slug = input.required<string>();
  readonly resources = input.required<readonly PublicResource[]>();
  readonly services = input.required<readonly PublicService[]>();
  readonly vertical = input.required<VerticalPreset>();
  /** Mostrador: pide elegir cliente y muestra notas. */
  readonly desk = input(false);
  /** Asistente paso a paso: una decisión por pantalla con resumen al pie. */
  readonly stepped = input(false);
  /** Selección inicial (borrador recuperado o tarjeta tocada fuera). */
  readonly preset = input<BookingFormPreset | null>(null);
  /** Zona del negocio: "hoy" y el primer día reservable se calculan en ella. */
  readonly timeZone = input<string | undefined>();
  /** Fija el recurso (ficha de un profesional concreto). */
  readonly lockedResourceId = input<string | null>(null);
  /**
   * El recurso fijado se eligió fuera (tarjeta de la galería) y el cliente
   * puede soltarlo: el asistente lo muestra con "Cambiar" y emite `resourceUnlock`.
   */
  readonly resourceChangeable = input(false);
  /** Fija el servicio (reagendar como cliente: sólo cambia la hora). */
  readonly lockedServiceId = input<string | null>(null);
  readonly submitting = input(false);
  readonly submitError = input<ApiError | null>(null);
  readonly submitLabel = input<string>('Reservar');
  /** Asistente: muestra "Salir"; quien lo aloja decide a dónde lleva (`closed`). */
  readonly closable = input(false);
  /**
   * El restaurante tiene plano: en el asistente, la mesa se elige sobre él
   * después de la hora (salvo que ya venga fijada).
   */
  readonly floorPlan = input(false);
  /**
   * Servicios en los que el cliente tiene una visita gratis por canjear (su
   * tarjeta de sellos): la reserva de uno de ellos sale gratis sola, así que
   * el formulario lo dice en vez del precio.
   */
  readonly freeServiceIds = input<readonly string[]>([]);

  readonly submitted = output<BookingSelection>();
  readonly resourceChange = output<string | null>();
  /** El cliente pidió cambiar el recurso fijado; quien aloja debe soltarlo. */
  readonly resourceUnlock = output<void>();
  /** El cliente salió del asistente, que ya quedó vacío. */
  readonly closed = output<void>();

  private readonly publicApi = inject(PublicBusinessService);
  private readonly clientsApi = inject(ClientsService);
  private readonly confirmation = inject(ConfirmationService);

  protected readonly partySize = signal<number | null>(null);
  protected readonly resourceId = signal<string | null>(null);
  protected readonly serviceId = signal<string | null>(null);
  protected readonly date = signal<string>('');
  protected readonly startTime = signal<string | null>(null);
  protected readonly notes = signal('');
  protected readonly client = signal<Client | null>(null);
  protected readonly clientSuggestions = signal<Client[]>([]);

  protected readonly slots = signal<AvailabilitySlot[]>([]);
  protected readonly slotsLoading = signal(false);
  protected readonly slotsError = signal<ApiError | null>(null);

  protected readonly asksPartySize = computed(() => this.vertical().asksPartySize);
  protected readonly kindLabels = KIND_LABELS;

  /** La mesa se elige sobre el plano (asistente público, mesa sin fijar). */
  protected readonly onPlan = computed(
    () => this.floorPlan() && this.stepped() && !this.lockedResourceId(),
  );
  protected readonly plan = signal<PublicFloorPlan | null>(null);
  protected readonly planLoading = signal(false);
  protected readonly planError = signal<ApiError | null>(null);
  /** La zona (lienzo) que se ve. */
  protected readonly planTab = signal<string | null>(null);

  protected readonly planTabs = computed(() =>
    (this.plan()?.plans ?? []).map((canvas) => ({
      id: canvas.id,
      label: canvas.name ?? 'Salón',
      free: canvas.tables.filter((table) => table.status === 'FREE').length,
    })),
  );

  protected readonly visibleCanvas = computed(() => {
    const plans = this.plan()?.plans ?? [];
    return plans.find((canvas) => canvas.id === this.planTab()) ?? (plans.length ? plans[0] : null);
  });

  protected readonly canvasTables = computed<CanvasTable[]>(() => {
    const canvas = this.visibleCanvas();
    const chosen = this.resourceId();
    const size = this.partySize();

    return (canvas?.tables ?? [])
      .filter((table) => table.placement)
      .map((table) => ({
        id: table.id,
        name: table.name,
        capacity: table.capacity,
        placement: table.placement!,
        tone: table.id === chosen ? 'chosen' : TABLE_TONE[table.status],
        ariaLabel: `${table.name}, ${table.capacity ?? '—'} personas, ${
          table.id === chosen
            ? 'elegida'
            : table.status === 'FREE'
              ? 'libre'
              : table.status === 'TOO_SMALL'
                ? `muy chica para ${size}`
                : 'no disponible a esa hora'
        }`,
        interactive: table.status === 'FREE',
      }));
  });

  protected readonly unplacedTables = computed(() => this.plan()?.unplaced ?? []);

  private readonly allPlanTables = computed(() => [
    ...(this.plan()?.plans ?? []).flatMap((canvas) => canvas.tables),
    ...this.unplacedTables(),
  ]);

  protected readonly anyFreeTable = computed(() =>
    this.allPlanTables().some((table) => table.status === 'FREE'),
  );

  /** La mesa elegida tal como la mostró el plano (con su zona). */
  protected readonly chosenTable = computed(() => {
    const id = this.resourceId();
    const table = this.allPlanTables().find((item) => item.id === id);
    if (!table) return null;

    const zone = this.plan()?.plans.find((canvas) => canvas.tables.some((t) => t.id === id));
    return { ...table, zone: zone ? (zone.name ?? 'Salón') : null };
  });

  /** Índice del paso visible; sólo se usa en modo asistente. */
  protected readonly stepIndex = signal(0);

  protected readonly steps = computed(() =>
    bookingSteps({
      asksPartySize: this.asksPartySize(),
      lockedResourceId: this.lockedResourceId(),
      lockedServiceId: this.lockedServiceId(),
      singleService: this.offeredServiceCount() === 1,
      floorPlan: this.floorPlan() && this.stepped(),
    }),
  );

  /**
   * Servicios que ofrecen los recursos posibles, sin contar comensales: así
   * el número de pasos no cambia mientras el cliente ajusta las personas.
   */
  private readonly offeredServiceCount = computed(() => {
    const locked = this.lockedResourceId();
    const resources = this.resources().filter((resource) => !locked || resource.id === locked);

    return new Set(resources.flatMap((resource) => resource.serviceIds)).size;
  });

  /** Con la mesa fijada no se piden más comensales de los que caben en ella. */
  protected readonly partyMax = computed(() => {
    const locked = this.resources().find((resource) => resource.id === this.lockedResourceId());

    return locked?.capacity ?? 50;
  });

  protected readonly currentStep = computed<BookingStep>(() => {
    const steps = this.steps();

    return steps[Math.min(this.stepIndex(), steps.length - 1)];
  });

  protected readonly isLastStep = computed(() => this.stepIndex() >= this.steps().length - 1);

  /**
   * Recursos que podrían atender: el fijado por la ficha, si lo hay, y en
   * restaurantes sólo las mesas donde caben los comensales.
   */
  private readonly availableResources = computed(() => {
    const size = this.partySize();
    const locked = this.lockedResourceId();

    return this.resources().filter(
      (resource) =>
        (!locked || resource.id === locked) &&
        (!this.asksPartySize() || !size || resource.capacity === null || resource.capacity >= size),
    );
  });

  /** Servicios que ofrece al menos uno de esos recursos. */
  protected readonly candidateServices = computed(() => {
    const offered = new Set(this.availableResources().flatMap((resource) => resource.serviceIds));

    return this.services().filter((service) => offered.has(service.id));
  });

  /** Quién ofrece el servicio elegido; sin servicio, nadie todavía. */
  protected readonly candidateResources = computed(() => {
    const serviceId = this.serviceId();

    return serviceId
      ? this.availableResources().filter((resource) => resource.serviceIds.includes(serviceId))
      : [];
  });

  protected readonly selectedResource = computed(
    () => this.resources().find((resource) => resource.id === this.resourceId()) ?? null,
  );

  protected readonly selectedService = computed(
    () => this.services().find((service) => service.id === this.serviceId()) ?? null,
  );

  /** La reserva que se está armando es el canje de la visita gratis. */
  protected readonly freeVisit = computed(() => {
    const serviceId = this.serviceId();
    return !!serviceId && this.freeServiceIds().includes(serviceId);
  });

  protected isFree(serviceId: string): boolean {
    return this.freeServiceIds().includes(serviceId);
  }

  protected readonly canSubmit = computed(
    () =>
      !!this.resourceId() &&
      !!this.serviceId() &&
      !!this.startTime() &&
      (!this.asksPartySize() || !!this.partySize()) &&
      (!this.desk() || !!this.client()) &&
      !this.submitting(),
  );

  /** Lo que falta contestar en el paso visible para poder seguir. */
  protected readonly canAdvance = computed(() => {
    switch (this.currentStep()) {
      case 'party':
        return !!this.partySize();
      case 'resource':
      case 'table':
        return !!this.resourceId();
      case 'service':
        return !!this.serviceId();
      case 'datetime':
        return !!this.startTime();
      default:
        return this.canSubmit();
    }
  });

  /**
   * El cliente ya contestó algo que tenía alternativa: hay qué perder al
   * empezar de nuevo. Lo que fijó la página o quedó elegido solo no cuenta.
   */
  protected readonly hasChoices = computed(() => {
    const steps = this.steps();

    return (
      !!this.startTime() ||
      (steps.includes('party') && !!this.partySize()) ||
      (steps.includes('service') && !!this.serviceId() && this.candidateServices().length > 1) ||
      (steps.includes('resource') && !!this.resourceId() && this.candidateResources().length > 1) ||
      (steps.includes('table') && !!this.resourceId()) ||
      (this.resourceChangeable() && !!this.lockedResourceId())
    );
  });

  protected readonly resourceQuestion = computed(() =>
    this.vertical().resourceKind === 'STAFF'
      ? '¿Con quién te atendemos?'
      : `Elige ${this.vertical().resourceOne.toLowerCase()}`,
  );

  /** Pie del asistente: qué lleva elegido y en qué paso va. */
  protected readonly footTitle = computed(() => {
    const parts: string[] = [];
    const service = this.selectedService();
    const resource = this.selectedResource();

    if (service) parts.push(service.name);
    if (resource) parts.push(resource.name);

    return parts.length ? parts.join(' · ') : this.stepCounter();
  });

  /** "Viernes 30 de octubre, 7:00 p. m." en cuanto hay hora elegida. */
  protected readonly when = computed(() => {
    const startTime = this.startTime();

    return startTime ? capitalize(formatDateTime(this.date(), startTime)) : null;
  });

  protected readonly readableTime = computed(() => {
    const startTime = this.startTime();

    return startTime ? formatTime(startTime) : '';
  });

  protected readonly footMeta = computed(() => this.when() ?? this.stepCounter());

  protected readonly submitErrorKey = computed(() => {
    const error = this.submitError();

    return error ? errorMessage(error) : null;
  });

  constructor() {
    // Selección inicial: se aplica una vez por cambio de preset.
    effect(() => {
      const preset = this.preset();
      const locked = this.lockedResourceId();
      this.lockedServiceId();

      untracked(() => {
        // Sin preset arranca en el hoy del negocio, no en el del navegador.
        this.date.set(preset?.date ?? today(this.timeZone()));
        if (preset?.partySize) this.partySize.set(preset.partySize);
        if (locked) this.resourceId.set(locked);
        else if (preset?.resourceId) this.resourceId.set(preset.resourceId);
        if (this.lockedServiceId()) this.serviceId.set(this.lockedServiceId());
        else if (preset?.serviceId) this.serviceId.set(preset.serviceId);
        if (preset?.startTime) this.startTime.set(preset.startTime);
        // Un borrador recuperado o una tarjeta tocada fuera adelantan el
        // asistente hasta la primera pregunta que sigue sin contestar.
        if (this.stepped()) this.syncStepToState();
      });
    });

    // Una mesa fijada donde no caben los comensales ya elegidos: se vuelven a
    // preguntar en vez de recortarlos a escondidas.
    effect(() => {
      const max = this.partyMax();

      untracked(() => {
        const size = this.partySize();
        if (size && size > max) {
          this.partySize.set(null);
          if (this.stepped()) this.syncStepToState();
        }
      });
    });

    // Si los pasos se acortan (deja de pedir comensales, se fija el recurso)
    // el índice no puede quedar fuera de rango.
    effect(() => {
      const last = this.steps().length - 1;

      untracked(() => {
        if (this.stepIndex() > last) this.stepIndex.set(last);
      });
    });

    // Con un solo servicio posible queda elegido; uno que ya nadie ofrece
    // (cambiaron los comensales) se suelta.
    effect(() => {
      const candidates = this.candidateServices();
      const current = untracked(this.serviceId);

      if (current && !candidates.some((service) => service.id === current)) {
        this.serviceId.set(candidates.length === 1 ? candidates[0].id : null);
      } else if (!current && candidates.length === 1) {
        this.serviceId.set(candidates[0].id);
      }
    });

    // Si quien estaba elegido no ofrece el servicio nuevo, se suelta; si sólo
    // una persona (o mesa) lo ofrece, queda elegida.
    // Sobre el plano la mesa la elige el cliente según lo libre a su hora: ni
    // se elige sola ni se suelta aquí (lo hace el plano al recargarse).
    effect(() => {
      const candidates = this.candidateResources();
      const current = untracked(this.resourceId);

      if (!untracked(this.serviceId) || this.onPlan()) {
        return;
      }

      if (current && !candidates.some((resource) => resource.id === current)) {
        const next = candidates.length === 1 ? candidates[0].id : null;
        this.resourceId.set(next);
        this.startTime.set(null);
        // Quien aloja el formulario (la galería del negocio) deja de marcarlo.
        this.resourceChange.emit(next);
      } else if (!current && candidates.length === 1) {
        this.resourceId.set(candidates[0].id);
        this.resourceChange.emit(candidates[0].id);
      }
    });

    // Cada cambio de recurso/servicio/fecha recarga los huecos. Sobre el
    // plano no hay mesa todavía: valen las horas con alguna mesa libre.
    effect(() => {
      const onPlan = this.onPlan();
      const resourceId = onPlan ? null : this.resourceId();
      const serviceId = this.serviceId();
      const date = this.date();
      const partySize = this.asksPartySize() ? (this.partySize() ?? undefined) : undefined;

      untracked(() =>
        onPlan
          ? this.loadTableSlots(serviceId, date, partySize)
          : this.loadSlots(resourceId, serviceId, date, partySize),
      );
    });

    // Con la hora elegida, el plano muestra qué mesas quedan libres a esa hora.
    effect(() => {
      const onPlan = this.onPlan();
      const serviceId = this.serviceId();
      const date = this.date();
      const time = this.startTime();
      const partySize = this.partySize();

      untracked(() => {
        if (onPlan && serviceId && time && partySize) {
          this.loadPlan({ serviceId, date, time, partySize });
        } else {
          this.plan.set(null);
        }
      });
    });
  }

  /** Toque en una mesa libre del plano (o de la lista de las que no están en él). */
  protected pickTable(id: string): void {
    const table = this.allPlanTables().find((item) => item.id === id);
    if (table?.status !== 'FREE') return;

    this.resourceId.set(id);
    this.resourceChange.emit(id);
  }

  protected pickForMe(): void {
    const best = pickBestTable(this.allPlanTables());
    if (!best) return;

    const canvas = this.plan()?.plans.find((item) => item.tables.some((t) => t.id === best.id));
    if (canvas) this.planTab.set(canvas.id);
    this.pickTable(best.id);
  }

  protected pickResource(id: string): void {
    this.resourceId.set(id);
    this.startTime.set(null);
    this.resourceChange.emit(id);
  }

  /** "Cambiar" del recurso fijado: se suelta y el asistente lo pregunta. */
  protected changeResource(): void {
    this.resourceId.set(null);
    this.startTime.set(null);
    this.resourceChange.emit(null);
    this.resourceUnlock.emit();
  }

  protected pickService(id: string): void {
    this.serviceId.set(id);
    this.startTime.set(null);
  }

  /**
   * "Empezar de nuevo": todo como al abrir el asistente. Lo que fija la página
   * (la ficha de un profesional, el servicio al reagendar) se queda; la
   * tarjeta tocada en la galería, en cambio, también se suelta.
   */
  protected restart(): void {
    this.partySize.set(null);
    this.startTime.set(null);
    this.notes.set('');
    this.client.set(null);
    this.date.set(today(this.timeZone()));
    this.stepIndex.set(0);
    this.serviceId.set(this.lockedServiceId() ?? onlyId(this.candidateServices()));

    if (this.resourceChangeable() && this.lockedResourceId()) {
      this.changeResource();
      return;
    }

    const resourceId =
      this.lockedResourceId() ?? (this.onPlan() ? null : onlyId(this.candidateResources()));
    this.resourceId.set(resourceId);
    this.resourceChange.emit(resourceId);
  }

  /** "Salir": con algo elegido se pregunta antes, porque se pierde. */
  protected exit(): void {
    const leave = (): void => {
      this.restart();
      this.closed.emit();
    };

    if (!this.hasChoices()) {
      leave();
      return;
    }

    this.confirmation.confirm({
      header: 'Salir de la reserva',
      message: 'Se perderá lo que llevas elegido. ¿Quieres salir?',
      icon: 'pi pi-sign-out',
      acceptLabel: 'Salir',
      rejectLabel: 'Seguir reservando',
      rejectButtonStyleClass: 'p-button-text',
      accept: leave,
    });
  }

  protected next(): void {
    if (!this.canAdvance()) {
      return;
    }

    this.stepIndex.update((index) => Math.min(index + 1, this.steps().length - 1));
  }

  protected back(): void {
    this.stepIndex.update((index) => Math.max(index - 1, 0));
  }

  /** Botón principal y tecla Enter: avanza, o reserva si ya es el último paso. */
  protected onPrimary(): void {
    if (this.isLastStep()) {
      this.submit();
    } else {
      this.next();
    }
  }

  protected stepLabel(step: BookingStep): string {
    switch (step) {
      case 'party':
        return 'Personas';
      case 'resource':
        return this.vertical().resourceOne;
      case 'service':
        return 'Servicio';
      case 'datetime':
        return 'Día y hora';
      case 'table':
        return this.vertical().resourceOne;
      default:
        return 'Confirmar';
    }
  }

  protected longDate(day: string): string {
    return day ? capitalize(formatLongDate(day)) : '';
  }

  private stepCounter(): string {
    return `Paso ${this.stepIndex() + 1} de ${this.steps().length}`;
  }

  /** El primer paso sin contestar (o el último): hasta ahí se puede llegar. */
  private readonly firstPendingIndex = computed(() => {
    const answered: Record<BookingStep, boolean> = {
      party: !!this.partySize(),
      resource: !!this.resourceId(),
      service: !!this.serviceId(),
      datetime: !!this.startTime(),
      table: !!this.resourceId(),
      confirm: false,
    };
    const steps = this.steps();
    const pending = steps.findIndex((step) => !answered[step]);

    return pending === -1 ? steps.length - 1 : pending;
  });

  /** Los pasos del progreso se tocan: atrás, o adelante si ya está contestado. */
  protected canReachStep(index: number): boolean {
    return index <= this.firstPendingIndex();
  }

  protected goToStep(index: number): void {
    if (this.canReachStep(index)) {
      this.stepIndex.set(index);
    }
  }

  private syncStepToState(): void {
    this.stepIndex.set(this.firstPendingIndex());
  }

  protected onDateChange(date: string): void {
    this.date.set(date);
    this.startTime.set(null);
  }

  protected searchClients(event: AutoCompleteCompleteEvent): void {
    this.clientsApi.list({ search: event.query, limit: 8 }).subscribe({
      next: (page) => this.clientSuggestions.set(page.items),
      error: () => this.clientSuggestions.set([]),
    });
  }

  protected submit(): void {
    const resourceId = this.resourceId();
    const serviceId = this.serviceId();
    const startTime = this.startTime();

    if (!resourceId || !serviceId || !startTime) {
      return;
    }

    this.submitted.emit({
      resourceId,
      serviceId,
      date: this.date(),
      startTime,
      partySize: this.asksPartySize() ? (this.partySize() ?? undefined) : undefined,
      notes: this.desk() ? this.notes().trim() || null : undefined,
      clientId: this.desk() ? this.client()?.id : undefined,
    });
  }

  private loadSlots(
    resourceId: string | null,
    serviceId: string | null,
    date: string,
    partySize: number | undefined,
  ): void {
    if (!resourceId || !serviceId) {
      this.slots.set([]);
      return;
    }

    this.slotsLoading.set(true);
    this.slotsError.set(null);

    this.publicApi.availability(this.slug(), resourceId, { date, serviceId, partySize }).subscribe({
      next: (availability) => {
        this.slots.set(availability.slots);
        this.slotsLoading.set(false);

        // Un borrador con hora ya ocupada se suelta en vez de fingir que sigue libre.
        const current = this.startTime();
        if (current && !availability.slots.some((slot) => slot.startTime === current)) {
          this.startTime.set(null);
        }
      },
      error: (error: ApiError) => {
        this.slots.set([]);
        this.slotsError.set(error);
        this.slotsLoading.set(false);
      },
    });
  }

  private loadTableSlots(
    serviceId: string | null,
    date: string,
    partySize: number | undefined,
  ): void {
    if (!serviceId || !partySize) {
      this.slots.set([]);
      return;
    }

    this.slotsLoading.set(true);
    this.slotsError.set(null);

    this.publicApi.tableSlots(this.slug(), { date, serviceId, partySize }).subscribe({
      next: (availability) => {
        this.slots.set(availability.slots);
        this.slotsLoading.set(false);

        const current = this.startTime();
        if (current && !availability.slots.some((slot) => slot.startTime === current)) {
          this.startTime.set(null);
        }
      },
      error: (error: ApiError) => {
        this.slots.set([]);
        this.slotsError.set(error);
        this.slotsLoading.set(false);
      },
    });
  }

  private loadPlan(query: {
    serviceId: string;
    date: string;
    time: string;
    partySize: number;
  }): void {
    this.planLoading.set(true);
    this.planError.set(null);

    this.publicApi.floorPlan(this.slug(), query).subscribe({
      next: (plan) => {
        this.plan.set(plan);
        this.planLoading.set(false);

        // La mesa elegida antes (otra hora, otro día) ya no está libre: se suelta.
        const chosen = this.resourceId();
        const table = this.allPlanTables().find((item) => item.id === chosen);
        if (chosen && table?.status !== 'FREE') {
          this.resourceId.set(null);
          this.resourceChange.emit(null);
        }

        // Se queda en la zona que miraba; si no, la de la mesa elegida o la primera.
        const tabs = plan.plans.map((canvas) => canvas.id);
        if (!tabs.includes(this.planTab() ?? '')) {
          const ofChosen = plan.plans.find((canvas) =>
            canvas.tables.some((t) => t.id === this.resourceId()),
          );
          this.planTab.set(ofChosen?.id ?? tabs[0] ?? null);
        }
      },
      error: (error: ApiError) => {
        this.plan.set(null);
        this.planError.set(error);
        this.planLoading.set(false);
      },
    });
  }

  protected errorKey(error: ApiError): string {
    return errorMessage(error);
  }
}
