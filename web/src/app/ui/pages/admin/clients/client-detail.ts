import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';

import type { ApiError } from '../../../../common/api-error';
import type { Booking } from '../../../../core/domain/bookings/bookings.models';
import type { ClientDetail } from '../../../../core/domain/clients/clients.models';
import { ClientsService } from '../../../../data/clients/clients.service';
import {
  AvatarInitials,
  EmptyState,
  Skeleton,
  StatusBadge,
  FreeBadge,
} from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';
import type { LoyaltyCard } from '../../../../core/domain/loyalty/loyalty.models';
import { BookingDetailDialog, LoyaltyCards } from '../../../shared/organisms';

/** Ficha del cliente con su historial de reservas. */
@Component({
  selector: 'app-client-detail',
  imports: [
    RouterLink,
    ButtonModule,
    AvatarInitials,
    EmptyState,
    Skeleton,
    StatusBadge,
    FreeBadge,
    PageHeader,
    BookingDetailDialog,
    LoyaltyCards,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <app-skeleton [count]="4" height="4rem" />
    } @else if (error()) {
      <app-empty-state icon="pi pi-exclamation-triangle" title="Algo salió mal">
        <p-button label="Volver" [outlined]="true" routerLink="/admin/clientes" />
      </app-empty-state>
    } @else if (client(); as client) {
      <app-page-header eyebrow="Cliente" [title]="client.name">
        <p-button
          label="Volver"
          icon="pi pi-arrow-left"
          [text]="true"
          routerLink="/admin/clientes"
        />
        <p-button
          label="Nueva reserva"
          icon="pi pi-plus"
          routerLink="/admin/agenda"
          [queryParams]="{ nueva: 1 }"
        />
      </app-page-header>

      <div class="sc-enter grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section class="sc-card flex flex-col items-center gap-3 p-6 text-center">
          <app-avatar [name]="client.name" size="xl" />
          <div>
            <p class="text-ink-500 text-lg font-semibold">{{ client.name }}</p>
            <p class="text-ink-300 text-sm">{{ client.phone }}</p>
            @if (client.email) {
              <p class="text-ink-300 text-sm">{{ client.email }}</p>
            }
          </div>
          <span
            class="rounded-full px-3 py-1 text-xs font-semibold"
            [class]="client.hasAccess ? 'bg-primary-50 text-primary-700' : 'bg-ink-50 text-ink-400'"
          >
            {{ client.hasAccess ? 'Con cuenta' : 'Sólo mostrador' }}
          </span>
          @if (!client.email) {
            <p class="text-xs text-amber-700">Sin correo no recibirá recordatorios ni avisos.</p>
          }
        </section>

        <section class="sc-card p-5 lg:col-span-2">
          <h2 class="text-ink-500 mb-3 font-bold">Historial ({{ client.bookings.length }})</h2>
          @if (client.bookings.length === 0) {
            <p class="sc-well text-ink-300 px-4 py-6 text-center text-sm">Sin reservas todavía.</p>
          } @else {
            <ul class="flex flex-col gap-2">
              @for (booking of client.bookings; track booking.id) {
                <li>
                  <button
                    type="button"
                    class="border-line flex w-full cursor-pointer items-center gap-3 rounded-xl border bg-white px-3 py-2.5 text-left"
                    (click)="open(booking)"
                  >
                    <div class="w-24 shrink-0">
                      <p class="text-ink-500 text-sm font-semibold">{{ booking.date }}</p>
                      <p class="text-ink-300 text-xs">{{ booking.startTime }}</p>
                    </div>
                    <div class="min-w-0 flex-1">
                      <p class="text-ink-500 truncate text-sm">{{ booking.service.name }}</p>
                      <p class="text-ink-300 truncate text-xs">{{ booking.resource.name }}</p>
                    </div>
                    @if (booking.loyaltyReward) {
                      <app-free-badge />
                    }
                    <app-status-badge [status]="booking.status" />
                  </button>
                </li>
              }
            </ul>
          }
        </section>

        @if (loyalty().length > 0) {
          <section class="flex flex-col gap-3 lg:col-span-3">
            <h2 class="text-ink-500 font-bold">Tarjetas de sellos</h2>
            <app-loyalty-cards [cards]="loyalty()" audience="business" />
          </section>
        }
      </div>

      <app-booking-detail-dialog
        [visible]="detailOpen()"
        (visibleChange)="detailOpen.set($event)"
        [booking]="selected()"
        [desk]="false"
        [readonly]="true"
      />
    }
  `,
})
export class ClientDetailPage {
  readonly clientId = input.required<string>();

  private readonly api = inject(ClientsService);
  protected readonly client = signal<ClientDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly selected = signal<Booking | null>(null);
  protected readonly detailOpen = signal(false);
  protected readonly loyalty = signal<LoyaltyCard[]>([]);

  constructor() {
    effect(() => {
      const id = this.clientId();
      untracked(() => this.load(id));
    });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.api.get(id).subscribe({
      next: (client) => {
        this.client.set(client);
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.loading.set(false);
      },
    });

    // Aparte de la ficha: si falla, la ficha se ve igual, sin tarjetas.
    this.loyalty.set([]);
    this.api.loyalty(id).subscribe({
      next: (cards) => this.loyalty.set(cards),
      error: () => undefined,
    });
  }

  protected open(booking: Booking): void {
    this.selected.set(booking);
    this.detailOpen.set(true);
  }
}
