import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectButtonModule } from 'primeng/selectbutton';
import { switchMap } from 'rxjs';

import type { ApiError } from '../../../../common/api-error';
import type { Booking, BookingListScope } from '../../../../core/domain/bookings/bookings.models';
import { LoyaltyStore } from '../../../../data/loyalty/loyalty.store';
import { MeService } from '../../../../data/me/me.service';
import { BusinessChangesService } from '../../../../data/public/business-changes.service';
import { PublicBusinessStore } from '../../../../data/public/public-business.store';
import { MONTH_SHORT_LABELS } from '../../../../common/labels';
import { EmptyState, Skeleton, StatusBadge, FreeBadge } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';
import {
  BookingDetailDialog,
  BookingForm,
  LoyaltyCards,
  ReviewPrompt,
  type BookingDialogAction,
  type BookingSelection,
} from '../../../shared/organisms';

/** Portal del cliente: sus reservas próximas y pasadas, con acciones. */
@Component({
  selector: 'app-my-bookings',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    DialogModule,
    SelectButtonModule,
    EmptyState,
    Skeleton,
    StatusBadge,
    FreeBadge,
    PageHeader,
    BookingDetailDialog,
    BookingForm,
    LoyaltyCards,
    ReviewPrompt,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-bookings.html',
})
export class MyBookingsPage {
  protected readonly monthShortLabels = MONTH_SHORT_LABELS;
  readonly slug = input.required<string>();

  private readonly api = inject(MeService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly store = inject(PublicBusinessStore);

  protected readonly scope = signal<BookingListScope>('upcoming');
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly selected = signal<Booking | null>(null);
  protected readonly detailOpen = signal(false);
  protected readonly actionBusy = signal(false);
  protected readonly actionError = signal<ApiError | null>(null);
  protected readonly rescheduleOpen = signal(false);
  protected readonly rescheduleBusy = signal(false);
  protected readonly rescheduleError = signal<ApiError | null>(null);
  protected readonly reviewPrompt = signal(false);
  /** Tarjetas de sellos (las sigue el marco del negocio, con sus avisos). */
  protected readonly loyalty = inject(LoyaltyStore);

  protected readonly scopeOptions = [
    { label: 'Próximas', value: 'upcoming' },
    { label: 'Pasadas', value: 'past' },
  ];

  constructor() {
    effect(() => {
      const scope = this.scope();
      untracked(() => this.load(scope));
    });

    // Si el negocio confirma, cancela o mueve una cita, se ve sin recargar.
    const changes = inject(BusinessChangesService);

    toObservable(this.slug)
      .pipe(
        switchMap((slug) => changes.changes(slug, 'bookings')),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.refresh());
  }

  protected load(scope = this.scope()): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.bookings(scope).subscribe({
      next: (bookings) => {
        this.bookings.set(bookings);
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.loading.set(false);
      },
    });
  }

  /**
   * El refresco de un aviso en vivo: sin esqueleto y, si falla, se queda lo
   * que había. La reserva abierta en el detalle pasa a su versión nueva.
   */
  private refresh(): void {
    const scope = this.scope();

    this.api.bookings(scope, true).subscribe({
      next: (bookings) => {
        if (this.scope() !== scope) {
          return;
        }

        this.bookings.set(bookings);

        const selected = this.selected();
        const fresh = selected && bookings.find((booking) => booking.id === selected.id);

        if (fresh) {
          this.selected.set(fresh);
        }
      },
      error: () => undefined,
    });
  }

  /** Cancelar la cita gratis gasta una de sus dos oportunidades: se avisa antes. */
  private cancelMessage(booking: Booking): string {
    const base = '¿Cancelar esta reserva? El horario quedará libre para otra persona.';

    if (!booking.loyaltyReward) {
      return base;
    }

    const card = this.loyalty.cards().find((item) => item.serviceId === booking.service.id);

    return card?.lastChance
      ? `${base} Es tu visita gratis y ya la cancelaste o faltaste una vez: si la cancelas, la pierdes.`
      : `${base} Es tu visita gratis: si la cancelas, te queda una sola oportunidad más para usarla.`;
  }

  /** "Ver cita" desde la tarjeta de sellos: la gratis ya aplicada. */
  protected openById(bookingId: string): void {
    const listed = this.bookings().find((booking) => booking.id === bookingId);

    if (listed) {
      this.open(listed);
      return;
    }

    this.api.booking(bookingId).subscribe({
      next: (booking) => this.open(booking),
      error: () => undefined,
    });
  }

  protected open(booking: Booking): void {
    this.selected.set(booking);
    this.actionError.set(null);
    this.detailOpen.set(true);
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
        message: this.cancelMessage(booking),
        header: 'Cancelar reserva',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Sí',
        rejectLabel: 'No',
        acceptButtonStyleClass: 'p-button-danger',
        accept: () => this.run(this.api.cancel(booking.id)),
      });
      return;
    }

    if (action === 'confirm') {
      this.run(this.api.confirm(booking.id), true);
    }
  }

  private run(request: ReturnType<MeService['confirm']>, askReview = false): void {
    this.actionBusy.set(true);
    this.actionError.set(null);
    request.subscribe({
      next: (updated) => {
        this.bookings.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
        this.selected.set(updated);
        this.actionBusy.set(false);
        this.loyalty.load();
        if (askReview && this.store.business()?.googleReviewUrl) {
          this.detailOpen.set(false);
          this.reviewPrompt.set(true);
        }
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
      .reschedule(booking.id, { date: selection.date, startTime: selection.startTime })
      .subscribe({
        next: (updated) => {
          this.bookings.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
          this.selected.set(updated);
          this.rescheduleBusy.set(false);
          this.rescheduleOpen.set(false);
          this.messages.add({ severity: 'success', summary: 'Reserva reagendada', life: 3000 });
        },
        error: (error: ApiError) => {
          this.rescheduleError.set(error);
          this.rescheduleBusy.set(false);
        },
      });
  }
}
