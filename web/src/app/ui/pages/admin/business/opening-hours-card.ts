import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { trackChanges } from '../../../../common/track-changes';
import {
  HOUR_OPTIONS,
  WEEK,
  openingHoursSummary,
  type OpeningHours,
} from '../../../../core/domain/business/opening-hours';
import { BusinessService } from '../../../../data/business/business.service';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { Skeleton } from '../../../shared/atoms';

/** Lo que se propone a un restaurante que todavía no tiene horario. */
const DEFAULT_OPENS_AT = '13:00';
const DEFAULT_CLOSES_AT = '23:00';

/**
 * El horario del restaurante: una hora de apertura, una de cierre y los días
 * que abre. Lo siguen todas las mesas salvo las de una zona con horario
 * propio; al guardarlo se escribe en ellas y las que se creen después lo
 * copian.
 */
@Component({
  selector: 'app-opening-hours-card',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    MessageModule,
    SelectModule,
    ToggleSwitchModule,
    Skeleton,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sc-card flex flex-col gap-5 p-5 md:p-6">
      <div>
        <h2 class="text-ink-500 font-bold">Horario</h2>
        <p class="text-ink-300 text-sm">
          Un solo horario para todos los días que abres. Vale para todas las mesas, salvo las de una
          zona con horario propio.
        </p>
      </div>

      @if (loading()) {
        <app-skeleton [count]="2" height="3rem" />
      } @else if (tableCount() === 0) {
        <p-message severity="info">
          <span>
            Crea primero tus mesas: el horario se aplica a todas.
            <a routerLink="/admin/recursos" class="font-semibold">Ir a Mesas</a>
          </span>
        </p-message>
      } @else {
        <div class="sc-enter grid max-w-md grid-cols-2 gap-4">
          <div class="flex flex-col gap-1.5">
            <label for="oh-opens">Abre a las</label>
            <p-select
              inputId="oh-opens"
              [options]="hours"
              [ngModel]="opensAt()"
              (ngModelChange)="opensAt.set($event)"
              styleClass="w-full"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="oh-closes">Cierra a las</label>
            <p-select
              inputId="oh-closes"
              [options]="closingHours()"
              [ngModel]="closesAt()"
              (ngModelChange)="chosenClose.set($event)"
              placeholder="Elige"
              styleClass="w-full"
            />
          </div>
        </div>

        <fieldset class="flex flex-col gap-3">
          <legend class="text-ink-500 mb-3 font-bold">Días que abre</legend>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-2.5">
            @for (day of week; track day.weekday) {
              <div
                class="border-line flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4"
                [class.bg-ink-50]="!isOpen(day.weekday)"
              >
                <label
                  [for]="'oh-day-' + day.weekday"
                  class="font-semibold"
                  [class.text-ink-300]="!isOpen(day.weekday)"
                  >{{ day.label }}</label
                >
                <p-toggleswitch
                  [inputId]="'oh-day-' + day.weekday"
                  [ngModel]="isOpen(day.weekday)"
                  (ngModelChange)="toggleDay(day.weekday, $event)"
                />
              </div>
            }
          </div>
        </fieldset>

        @if (closesAt()) {
          <p class="bg-primary-50 text-primary-800 rounded-xl px-4 py-3 text-sm">
            <i class="pi pi-clock mr-2" aria-hidden="true"></i>{{ summary() }}
          </p>
        } @else {
          <p-message severity="warn" text="El cierre tiene que ir después de la apertura." />
        }

        @if (error(); as error) {
          <p-message severity="error" [text]="errorText(error)" />
        }

        <div class="flex justify-end">
          <p-button
            label="Guardar horario"
            [loading]="busy()"
            [disabled]="!changes.dirty() || !closesAt()"
            (onClick)="save()"
          />
        </div>
      }
    </section>
  `,
})
export class OpeningHoursCard {
  private readonly api = inject(BusinessService);
  private readonly catalog = inject(CatalogStore);
  private readonly messages = inject(MessageService);

  protected readonly hours = [...HOUR_OPTIONS];
  protected readonly week = WEEK;

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly tableCount = signal(0);

  protected readonly weekdays = signal<number[]>([]);
  protected readonly opensAt = signal(DEFAULT_OPENS_AT);
  protected readonly chosenClose = signal<string | null>(DEFAULT_CLOSES_AT);

  /** Sólo se puede cerrar después de abrir; el resto ni se ofrece. */
  protected readonly closingHours = computed(() =>
    HOUR_OPTIONS.filter((hour) => hour > this.opensAt()),
  );
  /** El cierre elegido, o null si al mover la apertura quedó antes de ella. */
  protected readonly closesAt = computed(() => {
    const close = this.chosenClose();
    return close && close > this.opensAt() ? close : null;
  });
  protected readonly summary = computed(() =>
    openingHoursSummary(this.weekdays(), this.opensAt(), this.closesAt() ?? ''),
  );

  protected readonly changes = trackChanges(() => this.payload());

  constructor() {
    this.api.openingHours().subscribe({
      next: (hours) => {
        this.apply(hours);
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.loading.set(false);
      },
    });
  }

  protected isOpen(weekday: number): boolean {
    return this.weekdays().includes(weekday);
  }

  protected toggleDay(weekday: number, open: boolean): void {
    this.weekdays.update((days) =>
      open ? [...new Set([...days, weekday])] : days.filter((day) => day !== weekday),
    );
  }

  protected save(): void {
    const closesAt = this.closesAt();

    if (!closesAt) return;

    this.busy.set(true);
    this.error.set(null);

    this.api.replaceOpeningHours({ ...this.payload(), closesAt }).subscribe({
      next: (hours) => {
        this.apply(hours);
        this.busy.set(false);
        this.catalog.invalidate();
        this.messages.add({ severity: 'success', summary: 'Horario guardado', life: 2500 });
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.busy.set(false);
      },
    });
  }

  protected errorText(error: ApiError): string {
    return errorMessage(error);
  }

  /** `closesAt` puede no ser válido mientras se edita; por eso es opcional aquí. */
  private payload() {
    return {
      weekdays: [...this.weekdays()].sort((a, b) => a - b),
      opensAt: this.opensAt(),
      closesAt: this.closesAt() ?? '',
    };
  }

  private apply(hours: OpeningHours): void {
    this.tableCount.set(hours.tableCount);
    this.weekdays.set(hours.weekdays);
    this.opensAt.set(hours.opensAt ?? DEFAULT_OPENS_AT);
    this.chosenClose.set(hours.closesAt ?? DEFAULT_CLOSES_AT);
    // Sin horario guardado, lo propuesto ya cuenta como cambio por guardar.
    this.changes.markSaved(
      hours.opensAt ? this.payload() : { weekdays: [], opensAt: '', closesAt: '' },
    );
  }
}
