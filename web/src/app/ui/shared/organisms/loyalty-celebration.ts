import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import { formatDateTime } from '../../../common/dates';
import type { LoyaltyCard } from '../../../core/domain/loyalty/loyalty.models';

/** Ocho chispas alrededor del regalo, cada 45°. */
const SPARKS = Array.from({ length: 8 }, (_, index) => `${index * 45}deg`);

/**
 * Celebración de una visita gratis recién ganada. Sale una sola vez por
 * premio, en cualquier pantalla del negocio, en cuanto el barbero marca como
 * atendida la visita que llenó la tarjeta.
 */
@Component({
  selector: 'app-loyalty-celebration',
  imports: [RouterLink, ButtonModule, DialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="true"
      (visibleChange)="closed.emit()"
      [modal]="true"
      [draggable]="false"
      [dismissableMask]="true"
      [showHeader]="false"
      [style]="{ width: '24rem' }"
      [breakpoints]="{ '640px': '92vw' }"
    >
      <div class="flex flex-col items-center gap-4 pt-6 pb-1 text-center" role="status">
        <div class="relative flex h-24 w-24 items-center justify-center" aria-hidden="true">
          @for (angle of sparks; track angle) {
            <span
              class="bg-primary-400 sc-spark absolute h-2 w-2 rounded-full"
              [style.--sc-angle]="angle"
            ></span>
          }
          <span
            class="bg-primary sc-pop flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg"
          >
            <i class="pi pi-gift text-3xl"></i>
          </span>
        </div>

        <div class="flex flex-col gap-1.5">
          <p class="text-primary-700 text-xs font-bold tracking-wide uppercase">
            ¡Completaste tu tarjeta!
          </p>
          <h2 class="text-ink-500 text-xl font-bold">Tu próximo {{ serviceLabel() }} es gratis</h2>
          <p class="text-ink-300 text-sm">{{ detail() }}</p>
        </div>

        <div class="flex w-full flex-col gap-2">
          @if (card().rewardBooking) {
            <p-button
              label="Ver mis reservas"
              styleClass="w-full"
              [routerLink]="['/n', slug(), 'mis-reservas']"
              (onClick)="closed.emit()"
            />
          } @else {
            <p-button
              label="Canjear ahora"
              icon="pi pi-gift"
              styleClass="w-full"
              [routerLink]="['/n', slug()]"
              [queryParams]="{ servicio: card().serviceId }"
              (onClick)="closed.emit()"
            />
          }
          <p-button label="Genial" [text]="true" styleClass="w-full" (onClick)="closed.emit()" />
        </div>
      </div>
    </p-dialog>
  `,
})
export class LoyaltyCelebration {
  readonly card = input.required<LoyaltyCard>();
  readonly slug = input.required<string>();
  readonly closed = output<void>();

  protected readonly sparks = SPARKS;

  /** "corte de pelo": el nombre del servicio en minúscula dentro de la frase. */
  protected readonly serviceLabel = computed(() => this.card().serviceName.toLocaleLowerCase('es'));

  protected readonly detail = computed(() => {
    const booking = this.card().rewardBooking;

    if (booking) {
      return `Ya quedó aplicado a tu cita del ${formatDateTime(
        booking.date,
        booking.startTime,
      )}. No pagas nada en esa visita.`;
    }

    return 'Canjéala al reservar: tu próxima cita de este servicio no se cobra.';
  });
}
