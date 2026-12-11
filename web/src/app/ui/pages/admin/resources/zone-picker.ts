import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { Select, SelectModule } from 'primeng/select';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { TableZonesService } from '../../../../data/resources/table-zones.service';
import { TableZonesStore } from '../../../../data/resources/table-zones.store';

/**
 * La zona de una mesa: se elige de las que ya hay o se crea escribiendo su
 * nombre en el buscador. Es opcional: vaciarlo deja la mesa sin zona.
 */
@Component({
  selector: 'app-zone-picker',
  imports: [FormsModule, ButtonModule, SelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-select
      #select
      [inputId]="inputId()"
      [name]="inputId()"
      [options]="store.zones() ?? []"
      optionLabel="name"
      optionValue="id"
      [ngModel]="zoneId()"
      (ngModelChange)="zoneId.set($event ?? null)"
      [filter]="true"
      filterBy="name"
      filterPlaceholder="Busca o escribe una nueva"
      [showClear]="true"
      placeholder="Sin zona"
      emptyMessage="Todavía no hay zonas: escribe una arriba"
      emptyFilterMessage="No hay ninguna con ese nombre"
      [disabled]="disabled()"
      [loading]="store.loading()"
      (onFilter)="query.set($event.filter ?? '')"
      (onHide)="query.set('')"
      styleClass="w-full"
    >
      <ng-template #footer>
        @if (newName(); as name) {
          <div class="border-line border-t p-2">
            <p-button
              [label]="'Crear zona «' + name + '»'"
              icon="pi pi-plus"
              [text]="true"
              size="small"
              styleClass="w-full justify-start"
              [loading]="creating()"
              (onClick)="create(name)"
            />
          </div>
        }
        @if (error(); as error) {
          <p class="m-0 px-3 pb-2 text-xs text-red-600">{{ errorText(error) }}</p>
        }
      </ng-template>
    </p-select>
  `,
})
export class ZonePicker {
  /** La zona elegida; null = sin zona. */
  readonly zoneId = model<string | null>(null);
  readonly inputId = input('zone');
  readonly disabled = input(false);

  private readonly api = inject(TableZonesService);
  protected readonly store = inject(TableZonesStore);
  private readonly select = viewChild<Select>('select');

  protected readonly query = signal('');
  protected readonly creating = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  /** Lo escrito en el buscador, si todavía no es el nombre de una zona. */
  protected readonly newName = computed(() => {
    const name = this.query().trim().slice(0, 60);
    const key = normalize(name);

    if (!key || (this.store.zones() ?? []).some((zone) => normalize(zone.name) === key)) {
      return null;
    }

    return name;
  });

  constructor() {
    this.store.ensureLoaded();
  }

  protected create(name: string): void {
    this.creating.set(true);
    this.error.set(null);

    this.api.create({ name, hours: null }).subscribe({
      next: (zone) => {
        this.creating.set(false);
        this.store.put(zone);
        this.zoneId.set(zone.id);
        this.select()?.resetFilter();
        this.select()?.hide();
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.creating.set(false);
      },
    });
  }

  protected errorText(error: ApiError): string {
    return errorMessage(error);
  }
}

/** Como compara la base: sin mayúsculas ni acentos. */
function normalize(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
