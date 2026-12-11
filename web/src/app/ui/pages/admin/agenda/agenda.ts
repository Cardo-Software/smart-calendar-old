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
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SelectModule } from 'primeng/select';

import type { ApiError } from '../../../../common/api-error';
import {
  addDays,
  parseDateString,
  startOfWeek,
  toDateString,
  today,
} from '../../../../common/dates';
import type { Booking } from '../../../../core/domain/bookings/bookings.models';
import { AuthStore } from '../../../../data/auth/auth.store';
import { BookingsService } from '../../../../data/bookings/bookings.service';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { BusinessChangesService } from '../../../../data/public/business-changes.service';
import {
  AvatarInitials,
  EmptyState,
  Skeleton,
  StatusBadge,
  FreeBadge,
} from '../../../shared/atoms';
import { PageHeader, WeekStrip } from '../../../shared/molecules';
import { WEEKDAY_SHORT_LABELS } from '../../../../common/labels';
import {
  BookingDetailDialog,
  BookingForm,
  type BookingDialogAction,
  type BookingSelection,
} from '../../../shared/organisms';

type ViewMode = 'day' | 'week';

/**
 * Agenda del negocio: día o semana, filtro por recurso, alta desde
 * mostrador y todas las transiciones desde el detalle.
 */
@Component({
  selector: 'app-agenda',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    SelectButtonModule,
    SelectModule,
    AvatarInitials,
    EmptyState,
    Skeleton,
    StatusBadge,
    FreeBadge,
    PageHeader,
    WeekStrip,
    BookingForm,
    BookingDetailDialog,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agenda.html',
})
export class AgendaPage {
  /** `?nueva=1` abre directamente el alta. */
  readonly nueva = input<string | undefined>();

  private readonly api = inject(BookingsService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly auth = inject(AuthStore);
  protected readonly catalog = inject(CatalogStore);

  /** Hoy en la zona del negocio (la sesión ya la trae). */
  protected readonly todayKey = today(this.auth.business()?.timezone);
  protected readonly view = signal<ViewMode>('day');
  protected readonly date = signal(this.todayKey);
  protected readonly resourceFilter = signal<string | null>(null);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly createOpen = signal(false);
  protected readonly createBusy = signal(false);
  protected readonly createError = signal<ApiError | null>(null);

  protected readonly selected = signal<Booking | null>(null);
  protected readonly detailOpen = signal(false);
  protected readonly actionBusy = signal(false);
  protected readonly actionError = signal<ApiError | null>(null);

  protected readonly rescheduleOpen = signal(false);
  protected readonly rescheduleBusy = signal(false);
  protected readonly rescheduleError = signal<ApiError | null>(null);

  protected readonly viewOptions = [
    { label: 'Día', value: 'day' },
    { label: 'Semana', value: 'week' },
  ];

  protected readonly resourceOptions = computed(() => [
    { label: 'Todos', value: null },
    ...(this.catalog.resources() ?? []).map((resource) => ({
      label: resource.name,
      value: resource.id,
    })),
  ]);

  protected readonly weekdayShortLabels = WEEKDAY_SHORT_LABELS;

  /** Semana: reservas agrupadas por día. */
  protected readonly weekDays = computed(() => {
    const start = startOfWeek(parseDateString(this.date()));

    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      const key = toDateString(date);
      return {
        key,
        weekday: date.getDay(),
        dayNumber: date.getDate(),
        bookings: this.bookings().filter((booking) => booking.date === key),
      };
    });
  });

  protected readonly activeCount = computed(
    () => this.bookings().filter((b) => b.status === 'PENDING' || b.status === 'CONFIRMED').length,
  );

  constructor() {
    this.catalog.ensureLoaded();

    effect(() => {
      const view = this.view();
      const date = this.date();
      const resourceId = this.resourceFilter();
      untracked(() => this.load(view, date, resourceId));
    });

    effect(() => {
      if (this.nueva()) {
        untracked(() => this.createOpen.set(true));
      }
    });

    // Lo que el cliente hace por su lado —reservar, confirmar o cancelar desde
    // su portal, la app o el botón del correo— aparece en la agenda en el acto.
    inject(BusinessChangesService)
      .changes(this.auth.business()?.slug ?? '', 'bookings')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load(this.view(), this.date(), this.resourceFilter(), true));
  }

  /**
   * `silent` es el refresco de un aviso en vivo: sin esqueleto ni error a la
   * vista, y la reserva abierta en el detalle pasa a su versión nueva.
   */
  protected load(
    view = this.view(),
    date = this.date(),
    resourceId = this.resourceFilter(),
    silent = false,
  ): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }

    const request =
      view === 'day'
        ? this.api.listDay(date, resourceId ?? undefined, silent)
        : this.api.listRange(
            toDateString(startOfWeek(parseDateString(date))),
            toDateString(addDays(startOfWeek(parseDateString(date)), 6)),
            resourceId ?? undefined,
            silent,
          );

    request.subscribe({
      next: (bookings) => {
        this.bookings.set(bookings);
        this.loading.set(false);

        const selected = this.selected();
        const fresh = selected && bookings.find((booking) => booking.id === selected.id);

        if (fresh) {
          this.selected.set(fresh);
        }
      },
      error: (error: ApiError) => {
        if (!silent) {
          this.error.set(error);
          this.loading.set(false);
        }
      },
    });
  }

  /** Vuelve a pedir lo que se ve dejándolo en pantalla: sólo cambia lo nuevo. */
  private refresh(): void {
    this.load(this.view(), this.date(), this.resourceFilter(), true);
  }

  protected open(booking: Booking): void {
    this.selected.set(booking);
    this.actionError.set(null);
    this.detailOpen.set(true);
  }

  protected create(selection: BookingSelection): void {
    this.createBusy.set(true);
    this.createError.set(null);

    this.api
      .create({
        clientId: selection.clientId,
        resourceId: selection.resourceId,
        serviceId: selection.serviceId,
        date: selection.date,
        startTime: selection.startTime,
        partySize: selection.partySize,
        notes: selection.notes,
      })
      .subscribe({
        next: (booking) => {
          this.createBusy.set(false);
          this.createOpen.set(false);
          this.toast('Reserva creada');
          // Otro día lo carga el efecto; el mismo se refresca sin vaciar la lista.
          const sameDay = booking.date === this.date();
          this.date.set(booking.date);
          if (sameDay) this.refresh();
        },
        error: (error: ApiError) => {
          this.createError.set(error);
          this.createBusy.set(false);
        },
      });
  }

  protected onAction(action: BookingDialogAction): void {
    const booking = this.selected();

    if (!booking) return;

    if (action === 'reschedule') {
      this.rescheduleError.set(null);
      this.rescheduleOpen.set(true);
      return;
    }

    if (action === 'cancel') {
      this.confirmation.confirm({
        message:
          '¿Cancelar esta reserva? El cliente recibirá un aviso por correo si tiene uno registrado.',
        header: 'Cancelar reserva',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Sí',
        rejectLabel: 'No',
        acceptButtonStyleClass: 'p-button-danger',
        accept: () => this.transition(booking, 'cancel'),
      });
      return;
    }

    if (action === 'request-confirmation') {
      this.actionBusy.set(true);
      this.api.requestConfirmation(booking.id).subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.toast('Correo de confirmación enviado');
        },
        error: (error: ApiError) => {
          this.actionError.set(error);
          this.actionBusy.set(false);
        },
      });
      return;
    }

    this.transition(booking, action);
  }

  private transition(
    booking: Booking,
    action: 'confirm' | 'cancel' | 'complete' | 'no-show',
  ): void {
    this.actionBusy.set(true);
    this.actionError.set(null);

    this.api.changeStatus(booking.id, action).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.selected.set(updated);
        this.actionBusy.set(false);
        this.toast('Reserva actualizada');
      },
      error: (error: ApiError) => {
        this.actionError.set(error);
        this.actionBusy.set(false);
      },
    });
  }

  protected reschedule(selection: BookingSelection): void {
    const booking = this.selected();

    if (!booking) return;

    this.rescheduleBusy.set(true);
    this.rescheduleError.set(null);

    this.api
      .reschedule(booking.id, {
        date: selection.date,
        startTime: selection.startTime,
        resourceId: selection.resourceId !== booking.resource.id ? selection.resourceId : undefined,
        serviceId: selection.serviceId !== booking.service.id ? selection.serviceId : undefined,
      })
      .subscribe({
        next: (updated) => {
          this.rescheduleBusy.set(false);
          this.rescheduleOpen.set(false);
          this.selected.set(updated);
          this.toast('Reserva reagendada');
          this.refresh();
        },
        error: (error: ApiError) => {
          this.rescheduleError.set(error);
          this.rescheduleBusy.set(false);
        },
      });
  }

  private replace(updated: Booking): void {
    this.bookings.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
  }

  private toast(summary: string): void {
    this.messages.add({ severity: 'success', summary, life: 3000 });
  }
}
