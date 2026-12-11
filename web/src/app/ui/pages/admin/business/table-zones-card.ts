import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import {
  HOUR_OPTIONS,
  WEEK,
  openingHoursSummary,
} from '../../../../core/domain/business/opening-hours';
import type { TableZone, ZoneHours } from '../../../../core/domain/resources/table-zones.models';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { TableZonesService } from '../../../../data/resources/table-zones.service';
import { TableZonesStore } from '../../../../data/resources/table-zones.store';
import { Skeleton } from '../../../shared/atoms';

/** Lo que se propone al darle a una zona su propio horario. */
const DEFAULT_HOURS: ZoneHours = {
  weekdays: [1, 2, 3, 4, 5, 6, 0],
  opensAt: '13:00',
  closesAt: '23:00',
};

/**
 * Las zonas del restaurante (terraza, primer piso…). Se crean aquí o desde
 * la ficha de una mesa. Ninguna trae horario: siguen el del restaurante
 * hasta que se le da uno propio, y entonces sus mesas abren cuando abre ella.
 */
@Component({
  selector: 'app-table-zones-card',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    MessageModule,
    SelectModule,
    ToggleSwitchModule,
    Skeleton,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sc-card flex flex-col gap-5 p-5 md:p-6">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-ink-500 font-bold">Zonas</h2>
          <p class="text-ink-300 text-sm">
            Agrupa tus mesas: terraza, primer piso… Cada zona puede abrir en otro horario.
          </p>
        </div>
        <p-button label="Agregar zona" icon="pi pi-plus" [outlined]="true" (onClick)="openNew()" />
      </div>

      @if (store.zones() === null) {
        <app-skeleton [count]="2" height="3.5rem" />
      } @else if (store.zones()!.length === 0) {
        <p class="sc-well text-ink-300 m-0 px-4 py-4 text-center text-sm">
          Todavía no tienes zonas. Son opcionales: créalas aquí o al editar una mesa.
        </p>
      } @else {
        <ul class="sc-group m-0 list-none p-0">
          @for (zone of store.zones(); track zone.id) {
            <li class="sc-row py-3">
              <span
                class="bg-canvas text-ink-400 flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                ><i class="pi pi-map-marker" aria-hidden="true"></i
              ></span>
              <div class="min-w-0 flex-1">
                <p class="text-ink-500 m-0 truncate font-semibold">{{ zone.name }}</p>
                <p class="text-ink-300 m-0 text-sm">
                  {{ tablesLabel(zone.tableCount) }} · {{ hoursLabel(zone) }}
                </p>
              </div>
              <p-button
                icon="pi pi-pencil"
                [text]="true"
                [rounded]="true"
                [ariaLabel]="'Editar ' + zone.name"
                (onClick)="openEdit(zone)"
              />
              <p-button
                icon="pi pi-trash"
                severity="danger"
                [text]="true"
                [rounded]="true"
                [ariaLabel]="'Eliminar ' + zone.name"
                (onClick)="remove(zone)"
              />
            </li>
          }
        </ul>
      }
    </section>

    <p-dialog
      [visible]="editing() !== null"
      (visibleChange)="!$event && editing.set(null)"
      [modal]="true"
      [draggable]="false"
      [dismissableMask]="true"
      [header]="editing() === 'new' ? 'Nueva zona' : 'Editar zona'"
      [style]="{ width: '34rem' }"
      [breakpoints]="{ '640px': '96vw' }"
    >
      <form class="flex flex-col gap-5" (ngSubmit)="save()">
        <div class="flex flex-col gap-1.5">
          <label for="tz-name">Nombre</label>
          <input
            pInputText
            id="tz-name"
            name="name"
            class="w-full"
            maxlength="60"
            placeholder="Terraza, primer piso…"
            [ngModel]="name()"
            (ngModelChange)="name.set($event)"
          />
        </div>

        <div
          class="border-line flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4"
        >
          <label for="tz-own" class="flex flex-col">
            <span class="font-semibold">Horario propio</span>
            <span class="text-ink-300 text-xs">
              Apagado, la zona abre cuando abre el restaurante.
            </span>
          </label>
          <p-toggleswitch
            inputId="tz-own"
            name="ownHours"
            [ngModel]="ownHours()"
            (ngModelChange)="ownHours.set($event)"
          />
        </div>

        @if (ownHours()) {
          <div class="grid grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="tz-opens">Abre a las</label>
              <p-select
                inputId="tz-opens"
                name="opensAt"
                [options]="hours"
                [ngModel]="opensAt()"
                (ngModelChange)="opensAt.set($event)"
                styleClass="w-full"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="tz-closes">Cierra a las</label>
              <p-select
                inputId="tz-closes"
                name="closesAt"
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
            <div class="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
              @for (day of week; track day.weekday) {
                <div
                  class="border-line flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3"
                  [class.bg-ink-50]="!isOpen(day.weekday)"
                >
                  <label
                    [for]="'tz-day-' + day.weekday"
                    class="text-sm font-semibold"
                    [class.text-ink-300]="!isOpen(day.weekday)"
                    >{{ day.label }}</label
                  >
                  <p-toggleswitch
                    [inputId]="'tz-day-' + day.weekday"
                    [name]="'tz-day-' + day.weekday"
                    [ngModel]="isOpen(day.weekday)"
                    (ngModelChange)="toggleDay(day.weekday, $event)"
                  />
                </div>
              }
            </div>
          </fieldset>

          @if (closesAt()) {
            <p class="bg-primary-50 text-primary-800 m-0 rounded-xl px-4 py-3 text-sm">
              <i class="pi pi-clock mr-2" aria-hidden="true"></i>{{ summary() }}
            </p>
          } @else {
            <p-message severity="warn" text="El cierre tiene que ir después de la apertura." />
          }
        }

        @if (error(); as error) {
          <p-message severity="error" [text]="errorText(error)" />
        }

        <div class="flex justify-end gap-2">
          <p-button type="button" label="Cancelar" [text]="true" (onClick)="editing.set(null)" />
          <p-button type="submit" label="Guardar" [loading]="busy()" [disabled]="!canSave()" />
        </div>
      </form>
    </p-dialog>
  `,
})
export class TableZonesCard {
  private readonly api = inject(TableZonesService);
  private readonly catalog = inject(CatalogStore);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly store = inject(TableZonesStore);

  protected readonly hours = [...HOUR_OPTIONS];
  protected readonly week = WEEK;

  /** La zona abierta en el diálogo: 'new' para una nueva, null cerrado. */
  protected readonly editing = signal<TableZone | 'new' | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly name = signal('');
  protected readonly ownHours = signal(false);
  protected readonly weekdays = signal<number[]>([]);
  protected readonly opensAt = signal(DEFAULT_HOURS.opensAt);
  protected readonly chosenClose = signal<string | null>(DEFAULT_HOURS.closesAt);

  protected readonly closingHours = computed(() =>
    HOUR_OPTIONS.filter((hour) => hour > this.opensAt()),
  );
  protected readonly closesAt = computed(() => {
    const close = this.chosenClose();
    return close && close > this.opensAt() ? close : null;
  });
  protected readonly summary = computed(() =>
    openingHoursSummary(this.weekdays(), this.opensAt(), this.closesAt() ?? ''),
  );
  protected readonly canSave = computed(
    () => !this.busy() && this.name().trim().length > 0 && (!this.ownHours() || !!this.closesAt()),
  );

  constructor() {
    this.store.ensureLoaded();
  }

  protected tablesLabel(count: number): string {
    return count === 1 ? '1 mesa' : `${count} mesas`;
  }

  protected hoursLabel(zone: TableZone): string {
    return zone.hours
      ? openingHoursSummary(zone.hours.weekdays, zone.hours.opensAt, zone.hours.closesAt)
      : 'Horario del restaurante';
  }

  protected openNew(): void {
    this.fill('', null);
    this.editing.set('new');
  }

  protected openEdit(zone: TableZone): void {
    this.fill(zone.name, zone.hours);
    this.editing.set(zone);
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
    const editing = this.editing();
    const closesAt = this.closesAt();

    if (!editing || !this.canSave()) return;

    const payload = {
      name: this.name().trim(),
      hours:
        this.ownHours() && closesAt
          ? {
              weekdays: [...this.weekdays()].sort((a, b) => a - b),
              opensAt: this.opensAt(),
              closesAt,
            }
          : null,
    };

    this.busy.set(true);
    this.error.set(null);

    const request =
      editing === 'new' ? this.api.create(payload) : this.api.update(editing.id, payload);

    request.subscribe({
      next: (zone) => {
        this.busy.set(false);
        this.store.put(zone);
        // El horario de sus mesas cambió y su nombre se ve en la lista.
        this.catalog.invalidate();
        this.editing.set(null);
        this.messages.add({ severity: 'success', summary: `${zone.name} guardada`, life: 2500 });
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.busy.set(false);
      },
    });
  }

  protected remove(zone: TableZone): void {
    this.confirmation.confirm({
      header: `Eliminar ${zone.name}`,
      message:
        zone.tableCount > 0
          ? `Sus ${this.tablesLabel(zone.tableCount)} se quedan, sin zona y con el horario del restaurante. ¿Continuar?`
          : '¿Eliminar esta zona?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () =>
        this.api.remove(zone.id).subscribe({
          next: () => {
            this.store.drop(zone.id);
            this.catalog.invalidate();
            this.messages.add({
              severity: 'success',
              summary: `${zone.name} se eliminó`,
              life: 2500,
            });
          },
          error: (error: ApiError) =>
            this.messages.add({ severity: 'error', summary: errorMessage(error), life: 4000 }),
        }),
    });
  }

  protected errorText(error: ApiError): string {
    return errorMessage(error);
  }

  private fill(name: string, hours: ZoneHours | null): void {
    const shown = hours ?? DEFAULT_HOURS;

    this.name.set(name);
    this.ownHours.set(hours !== null);
    this.weekdays.set(shown.weekdays);
    this.opensAt.set(shown.opensAt);
    this.chosenClose.set(shown.closesAt);
    this.error.set(null);
  }
}
