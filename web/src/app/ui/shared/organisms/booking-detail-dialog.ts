import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import { type ApiError } from '../../../common/api-error';
import { KIND_LABELS, errorMessage } from '../../../common/labels';
import type { Booking } from '../../../core/domain/bookings/bookings.models';
import { AvatarInitials, StatusBadge, FreeBadge } from '../atoms';

export type BookingDialogAction =
  'confirm' | 'cancel' | 'complete' | 'no-show' | 'reschedule' | 'request-confirmation';

/**
 * Detalle flotante de una reserva con las acciones que admite su estado.
 * `desk` habilita las acciones de mostrador (completar, no asistió, pedir
 * confirmación); el cliente sólo confirma, cancela o reagenda las suyas.
 */
@Component({
  selector: 'app-booking-detail-dialog',
  imports: [DialogModule, ButtonModule, AvatarInitials, StatusBadge, FreeBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="visible.set($event)"
      [modal]="true"
      [draggable]="false"
      [dismissableMask]="true"
      header="Detalle de la reserva"
      [style]="{ width: '30rem' }"
      [breakpoints]="{ '640px': '94vw' }"
    >
      @if (booking(); as booking) {
        <div class="flex flex-col gap-5">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-ink-500 text-2xl font-bold">
                {{ booking.startTime }} – {{ booking.endTime }}
              </p>
              <p class="text-ink-300 text-sm first-letter:uppercase">{{ longDate() }}</p>
            </div>
            <div class="flex flex-col items-end gap-1">
              <app-status-badge [status]="booking.status" />
              @if (booking.loyaltyReward) {
                <app-free-badge />
              }
            </div>
          </div>
          @if (booking.loyaltyReward) {
            <p class="bg-primary-50 text-primary-700 rounded-xl px-4 py-3 text-sm">
              <i class="pi pi-gift mr-1" aria-hidden="true"></i>
              Esta visita es la gratis de la tarjeta de sellos: no se cobra.
            </p>
          }

          <dl class="border-line divide-line grid grid-cols-1 divide-y rounded-xl border text-sm">
            <div class="flex items-center gap-3 px-4 py-3">
              <app-avatar [name]="booking.client.name" size="sm" />
              <div class="min-w-0 flex-1">
                <dt class="text-ink-300 text-xs">Cliente</dt>
                <dd class="text-ink-500 truncate font-medium">{{ booking.client.name }}</dd>
                <dd class="text-ink-300 truncate text-xs">
                  {{ booking.client.phone }}
                  @if (booking.client.email) {
                    · {{ booking.client.email }}
                  }
                </dd>
              </div>
            </div>
            <div class="flex justify-between gap-3 px-4 py-3">
              <dt class="text-ink-300">Servicio</dt>
              <dd class="text-ink-500 text-right font-medium">
                {{ booking.service.name }}
                <span class="text-ink-300 text-xs"
                  >· {{ booking.service.durationMinutes }} min</span
                >
              </dd>
            </div>
            <div class="flex justify-between gap-3 px-4 py-3">
              <dt class="text-ink-300">{{ kindLabels[booking.resource.kind] }}</dt>
              <dd class="text-ink-500 font-medium">{{ booking.resource.name }}</dd>
            </div>
            @if (booking.partySize) {
              <div class="flex justify-between gap-3 px-4 py-3">
                <dt class="text-ink-300">Personas</dt>
                <dd class="text-ink-500 font-medium">{{ booking.partySize }}</dd>
              </div>
            }
            @if (booking.notes) {
              <div class="px-4 py-3">
                <dt class="text-ink-300 text-xs">Notas</dt>
                <dd class="text-ink-500">{{ booking.notes }}</dd>
              </div>
            }
            @if (desk()) {
              <div class="flex justify-between gap-3 px-4 py-3">
                <dt class="text-ink-300">Recordatorio</dt>
                <dd class="text-ink-500 font-medium">
                  {{ booking.reminderSentAt ? 'Enviado' : 'Pendiente' }}
                </dd>
              </div>
            }
          </dl>

          @if (error(); as error) {
            <p class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorKey(error) }}</p>
          }

          <div class="flex flex-wrap justify-end gap-2" [hidden]="readonly()">
            @if (isActive()) {
              <p-button
                label="Reagendar"
                icon="pi pi-calendar"
                [text]="true"
                [disabled]="busy()"
                (onClick)="action.emit('reschedule')"
              />
              <p-button
                label="Cancelar reserva"
                icon="pi pi-times"
                severity="danger"
                [outlined]="true"
                [disabled]="busy()"
                (onClick)="action.emit('cancel')"
              />
            }
            @if (booking.status === 'PENDING') {
              @if (desk()) {
                <p-button
                  label="Pedir confirmación"
                  icon="pi pi-envelope"
                  [outlined]="true"
                  [disabled]="busy()"
                  (onClick)="action.emit('request-confirmation')"
                />
              }
              <p-button
                label="Confirmar"
                icon="pi pi-check"
                [loading]="busy()"
                (onClick)="action.emit('confirm')"
              />
            }
            @if (desk() && booking.status === 'CONFIRMED') {
              <p-button
                label="No asistió"
                icon="pi pi-user-minus"
                severity="secondary"
                [outlined]="true"
                [disabled]="busy()"
                (onClick)="action.emit('no-show')"
              />
              <p-button
                label="Completada"
                icon="pi pi-check-circle"
                [loading]="busy()"
                (onClick)="action.emit('complete')"
              />
            }
          </div>
        </div>
      }
    </p-dialog>
  `,
})
export class BookingDetailDialog {
  protected readonly kindLabels = KIND_LABELS;
  readonly visible = model(false);
  readonly booking = input<Booking | null>(null);
  readonly desk = input(false);
  /** Sólo lectura: ficha del cliente, historial. */
  readonly readonly = input(false);
  readonly busy = input(false);
  readonly error = input<ApiError | null>(null);
  readonly action = output<BookingDialogAction>();

  protected readonly isActive = computed(() => {
    const status = this.booking()?.status;

    return status === 'PENDING' || status === 'CONFIRMED';
  });

  protected readonly longDate = computed(() => {
    const booking = this.booking();

    if (!booking) {
      return '';
    }

    const [year, month, day] = booking.date.split('-').map(Number);

    return new Intl.DateTimeFormat('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, month - 1, day));
  });

  protected errorKey(error: ApiError): string {
    return errorMessage(error);
  }
}
