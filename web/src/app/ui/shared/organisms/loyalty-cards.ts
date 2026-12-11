import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { capitalize, formatDateTime } from '../../../common/dates';
import {
  loyaltyProgress,
  type LoyaltyCard,
  type LoyaltyNews,
} from '../../../core/domain/loyalty/loyalty.models';

interface Slot {
  filled: boolean;
  /** Sello recién ganado: se estampa. */
  fresh: boolean;
  /** Retraso de su animación, para estampar varios uno tras otro. */
  delay: string;
}

interface CardRow {
  card: LoyaltyCard;
  slots: Slot[];
  /** Tiene una gratis ganada o reservada: se muestra como vale aparte. */
  voucher: string | null;
  /** Acaba de ganar la gratis: la tarjeta late. */
  celebrate: boolean;
  progress: string;
  label: string;
}

/**
 * Tarjetas de sellos: una por servicio con promoción. Cada casilla es una
 * visita atendida; al llenarlas el cliente gana un vale por la siguiente
 * visita gratis, que se muestra aparte mientras la tarjeta vuelve a empezar.
 *
 * `fresh` trae lo que acaba de cambiar (ver LoyaltyStore) para animarlo.
 */
@Component({
  selector: 'app-loyalty-cards',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
      @for (row of rows(); track row.card.serviceId) {
        <li
          class="sc-card flex flex-col gap-3 p-4"
          [class.!border-primary-300]="row.voucher"
          [class.sc-reward-glow]="row.celebrate"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="text-ink-500 min-w-0 truncate font-semibold">{{ row.card.serviceName }}</p>
            <span class="text-ink-300 shrink-0 text-xs">
              Cada {{ row.card.visitsRequired }}, la {{ row.card.visitsRequired + 1 }}ª gratis
            </span>
          </div>

          @if (row.voucher) {
            <div
              class="bg-primary flex items-center gap-3 rounded-xl px-3 py-2.5 text-white"
              [class.sc-pop]="row.celebrate"
            >
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20"
                aria-hidden="true"
              >
                <i class="pi pi-gift"></i>
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-sm leading-tight font-bold">
                  {{ client() ? 'Tienes una visita gratis' : 'Tiene una visita gratis' }}
                </p>
                <p class="text-xs leading-snug text-white/85">{{ row.voucher }}</p>
              </div>
              @if (client() && slug() && !row.card.rewardBooking) {
                <a
                  class="text-primary-700 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold no-underline shadow-sm transition-transform duration-150 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
                  [routerLink]="['/n', slug()]"
                  [queryParams]="{ servicio: row.card.serviceId }"
                  [attr.aria-label]="'Canjear visita gratis de ' + row.card.serviceName"
                >
                  Canjear
                  <i class="pi pi-arrow-right text-xs" aria-hidden="true"></i>
                </a>
              } @else if (client() && row.card.rewardBooking; as booking) {
                <button
                  type="button"
                  class="text-primary-700 inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-none bg-white px-4 text-sm font-bold shadow-sm transition-transform duration-150 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
                  (click)="openBooking.emit(booking.id)"
                >
                  Ver cita
                </button>
              }
            </div>
          }

          <div class="flex flex-col gap-1.5">
            <div class="flex flex-wrap gap-1.5" role="img" [attr.aria-label]="row.label">
              @for (slot of row.slots; track $index) {
                <span
                  class="flex h-8 w-8 items-center justify-center rounded-full border-2"
                  [class]="
                    slot.filled ? 'border-primary bg-primary text-white' : 'border-line bg-white'
                  "
                  [class.sc-stamp]="slot.fresh"
                  [style.--sc-stamp-delay]="slot.delay"
                >
                  @if (slot.filled) {
                    <i class="pi pi-check text-[0.7rem]" aria-hidden="true"></i>
                  }
                </span>
              }
              <span
                class="border-line text-ink-200 flex h-8 w-8 items-center justify-center rounded-full border-2 border-dashed"
              >
                <i class="pi pi-gift text-xs" aria-hidden="true"></i>
              </span>
            </div>
            <p class="text-ink-300 text-sm">{{ row.progress }}</p>
          </div>

          @if (row.card.lastChance) {
            <p
              class="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700"
            >
              <i class="pi pi-exclamation-triangle mt-0.5 text-xs" aria-hidden="true"></i>
              {{ lastChanceMessage() }}
            </p>
          }
        </li>
      }
    </ul>
  `,
})
export class LoyaltyCards {
  readonly cards = input.required<LoyaltyCard[]>();
  /** Quién la lee: el propio cliente o el negocio. */
  readonly audience = input<'client' | 'business'>('client');
  /** Lo que acaba de cambiar, por servicio, para animarlo. */
  readonly fresh = input<Record<string, LoyaltyNews>>({});
  /** Negocio del cliente: con él aparece "Canjear" en la visita gratis. */
  readonly slug = input<string | null>(null);
  /** "Ver cita" en una gratis ya aplicada: el id de esa reserva. */
  readonly openBooking = output<string>();

  protected readonly client = computed(() => this.audience() === 'client');

  protected readonly lastChanceMessage = computed(() =>
    this.client()
      ? 'Última oportunidad: ya cancelaste o faltaste una vez. Si vuelve a pasar, pierdes esta visita gratis.'
      : 'Última oportunidad: ya falló una vez esta visita gratis. Si cancela o no llega otra vez, la pierde.',
  );

  protected readonly rows = computed<CardRow[]>(() => {
    const fresh = this.fresh();

    return this.cards().map((card) => {
      const progress = loyaltyProgress(card);
      const news = fresh[card.serviceId];
      const firstFresh = progress.filled - (news?.newStamps ?? 0);

      return {
        card,
        slots: Array.from({ length: card.visitsRequired }, (_, index) => ({
          filled: index < progress.filled,
          fresh: !!news && index >= firstFresh && index < progress.filled,
          delay: `${200 + Math.max(index - firstFresh, 0) * 140}ms`,
        })),
        voucher: progress.rewardReady ? this.voucher(card) : null,
        celebrate: !!news?.newReward,
        progress: this.progress(card, progress.missing, progress.rewardReady),
        label: `${progress.filled} de ${card.visitsRequired} sellos`,
      };
    });
  });

  private voucher(card: LoyaltyCard): string {
    if (card.rewardBooking) {
      const when = capitalize(
        formatDateTime(card.rewardBooking.date, card.rewardBooking.startTime),
      );
      return this.client() ? `Ya está aplicada a tu cita: ${when}.` : `Apartada para: ${when}.`;
    }

    return this.client()
      ? 'Canjéala al reservar: tu próxima cita de este servicio no se cobra.'
      : 'Se aplica sola en su próxima reserva de este servicio.';
  }

  private progress(card: LoyaltyCard, missing: number, rewardReady: boolean): string {
    const visits = missing === 1 ? 'visita' : 'visitas';
    const verb = missing === 1 ? 'falta' : 'faltan';
    const who = this.client() ? `Te ${verb}` : `Le ${verb}`;
    const next = rewardReady ? 'la siguiente gratis' : 'la gratis';

    if (card.stamps === 0 && rewardReady) {
      return this.client()
        ? 'Tarjeta nueva: tus próximas visitas ya suman para otra gratis.'
        : 'Tarjeta nueva: sus próximas visitas suman para otra gratis.';
    }

    return `${card.stamps} de ${card.visitsRequired}. ${who} ${missing} ${visits} para ${next}.`;
  }
}
