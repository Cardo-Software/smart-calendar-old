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
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { forkJoin, type Observable } from 'rxjs';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { trackChanges } from '../../../../common/track-changes';
import {
  openingHoursSummary,
  type OpeningHours,
} from '../../../../core/domain/business/opening-hours';
import { AuthStore } from '../../../../data/auth/auth.store';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { BusinessService } from '../../../../data/business/business.service';
import { ResourcesService } from '../../../../data/resources/resources.service';
import { TableZonesStore } from '../../../../data/resources/table-zones.store';
import { Skeleton } from '../../../shared/atoms';
import { ZonePicker } from './zone-picker';

/**
 * Una mesa se ve y se edita sin salir de la lista: su nombre, su zona,
 * cuántos caben y qué servicios ofrece, con un solo «Guardar». El horario no
 * es suyo —abre cuando abre su zona, si la zona tiene horario, o el
 * restaurante—, así que aquí sólo se lee.
 *
 * Está abierto mientras `resourceId` tenga una mesa; al cerrarse avisa con
 * `closed` y la lista suelta el id.
 */
@Component({
  selector: 'app-table-dialog',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    Skeleton,
    ZonePicker,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="!!resourceId()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      [draggable]="false"
      [dismissableMask]="true"
      [header]="title()"
      [style]="{ width: '36rem' }"
      [breakpoints]="{ '640px': '96vw' }"
    >
      @if (loading()) {
        <app-skeleton [count]="4" height="3rem" />
      } @else if (loadError(); as error) {
        <!-- Sin la mesa no hay nada que guardar ni dar de baja: sólo el error. -->
        <p-message severity="error" [text]="errorText(error)" />
      } @else {
        <form id="table-form" class="sc-enter flex flex-col gap-6" (ngSubmit)="save()">
          <!-- Datos -->
          <section class="flex flex-col gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="td-name">Nombre</label>
              <input
                pInputText
                id="td-name"
                name="name"
                class="w-full"
                maxlength="120"
                [disabled]="!auth.isOwner()"
                [ngModel]="name()"
                (ngModelChange)="name.set($event)"
              />
              @if (name().trim().length < 2) {
                <small class="text-xs text-red-600">Pon un nombre de al menos 2 letras.</small>
              }
            </div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <div class="flex flex-col gap-1.5">
                <label for="td-zone">Zona <span class="text-ink-300">(opcional)</span></label>
                <app-zone-picker
                  inputId="td-zone"
                  [disabled]="!auth.isOwner()"
                  [(zoneId)]="zoneId"
                />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="td-capacity">Personas</label>
                <p-inputnumber
                  inputId="td-capacity"
                  name="capacity"
                  [disabled]="!auth.isOwner()"
                  [ngModel]="capacity()"
                  (ngModelChange)="capacity.set($event)"
                  [min]="1"
                  [max]="500"
                  [showButtons]="true"
                  styleClass="w-full"
                />
              </div>
            </div>
          </section>

          <!-- Servicios que ofrece -->
          <section class="flex flex-col gap-3">
            <div>
              <h3 class="text-ink-500 text-sm font-bold">Servicios que ofrece</h3>
              <p class="text-ink-300 text-xs">Sólo se reservan en esta mesa los marcados.</p>
            </div>
            @if ((catalog.services() ?? []).length === 0) {
              <p class="sc-well text-ink-300 px-4 py-4 text-center text-sm">
                Primero crea servicios en
                <a routerLink="/admin/servicios" class="text-primary-700 font-medium">Servicios</a>
              </p>
            } @else {
              <ul class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                @for (service of catalog.services(); track service.id) {
                  <li>
                    <label
                      class="sc-choice"
                      [class.sc-choice-active]="serviceIds().includes(service.id)"
                    >
                      <p-checkbox
                        [binary]="true"
                        [inputId]="'td-svc-' + service.id"
                        [name]="'td-svc-' + service.id"
                        [disabled]="!auth.isOwner()"
                        [ngModel]="serviceIds().includes(service.id)"
                        (ngModelChange)="toggleService(service.id, $event)"
                      />
                      <span class="min-w-0 flex-1">
                        <span class="block truncate">{{ service.name }}</span>
                        <span class="text-ink-300 text-xs font-normal"
                          >{{ service.durationMinutes }} min</span
                        >
                      </span>
                    </label>
                  </li>
                }
              </ul>
            }
          </section>

          <!-- Horario: el de su zona o el del restaurante, sólo de lectura -->
          <section class="sc-well flex items-start gap-3 px-4 py-3">
            <i class="pi pi-clock text-primary-700 mt-0.5" aria-hidden="true"></i>
            <div class="min-w-0 flex-1 text-sm">
              <p class="text-ink-500 m-0 font-semibold">{{ hours().title }}</p>
              <p class="text-ink-400 m-0">{{ hours().summary }}</p>
            </div>
            @if (auth.isOwner()) {
              <a
                routerLink="/admin/negocio"
                class="text-primary-700 shrink-0 text-sm font-semibold"
                (click)="closed.emit()"
                >Cambiar</a
              >
            }
          </section>

          @if (error(); as error) {
            <p-message severity="error" [text]="errorText(error)" />
          }
        </form>
      }

      <ng-template #footer>
        @if (loadError()) {
          <p-button label="Cerrar" [text]="true" (onClick)="closed.emit()" />
        } @else if (auth.isOwner() && !loading()) {
          <div class="flex w-full flex-wrap items-center justify-between gap-2">
            <p-button
              label="Dar de baja"
              icon="pi pi-trash"
              severity="danger"
              [text]="true"
              (onClick)="archive()"
            />
            <div class="flex gap-2">
              <p-button label="Cancelar" [text]="true" (onClick)="closed.emit()" />
              <p-button
                label="Guardar"
                [loading]="busy()"
                [disabled]="!canSave()"
                (onClick)="save()"
              />
            </div>
          </div>
        }
      </ng-template>
    </p-dialog>
  `,
})
export class TableDialog {
  /** La mesa abierta, o null con el diálogo cerrado. */
  readonly resourceId = input<string | null>(null);
  readonly closed = output<void>();

  private readonly api = inject(ResourcesService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly business = inject(BusinessService);
  private readonly zones = inject(TableZonesStore);
  protected readonly auth = inject(AuthStore);
  protected readonly catalog = inject(CatalogStore);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  /** La mesa no se pudo leer: el diálogo enseña sólo esto. */
  protected readonly loadError = signal<ApiError | null>(null);

  protected readonly title = signal('Mesa');
  protected readonly name = signal('');
  protected readonly zoneId = signal<string | null>(null);
  protected readonly capacity = signal<number | null>(null);
  protected readonly serviceIds = signal<string[]>([]);
  private readonly restaurantHours = signal<OpeningHours | null>(null);

  /** El horario que tendrá con la zona elegida, aunque todavía no se guarde. */
  protected readonly hours = computed(() => {
    const zone = this.zones.zones()?.find((item) => item.id === this.zoneId());

    if (zone?.hours) {
      return {
        title: `Horario de ${zone.name}`,
        summary: openingHoursSummary(zone.hours.weekdays, zone.hours.opensAt, zone.hours.closesAt),
      };
    }

    const restaurant = this.restaurantHours();

    return {
      title: 'Horario del restaurante',
      summary:
        restaurant?.opensAt && restaurant.closesAt
          ? openingHoursSummary(restaurant.weekdays, restaurant.opensAt, restaurant.closesAt)
          : 'Todavía no tiene horario.',
    };
  });

  protected readonly infoChanges = trackChanges(() => this.infoPayload());
  protected readonly servicesChanges = trackChanges(() => [...this.serviceIds()].sort());

  protected readonly canSave = computed(
    () =>
      !this.busy() &&
      this.name().trim().length >= 2 &&
      !!this.capacity() &&
      (this.infoChanges.dirty() || this.servicesChanges.dirty()),
  );

  constructor() {
    this.catalog.ensureLoaded();

    effect(() => {
      const id = this.resourceId();
      if (id) untracked(() => this.load(id));
    });
  }

  protected toggleService(serviceId: string, checked: boolean): void {
    this.serviceIds.update((ids) =>
      checked ? [...new Set([...ids, serviceId])] : ids.filter((id) => id !== serviceId),
    );
  }

  /** Un solo botón guarda la ficha y los servicios: lo que haya cambiado. */
  protected save(): void {
    const id = this.resourceId();

    if (!id || this.loadError() || !this.canSave()) return;

    const requests: Observable<unknown>[] = [];

    if (this.infoChanges.dirty()) {
      requests.push(this.api.update(id, this.infoPayload()));
    }
    if (this.servicesChanges.dirty()) {
      requests.push(this.api.replaceServices(id, this.serviceIds()));
    }

    this.busy.set(true);
    this.error.set(null);

    forkJoin(requests).subscribe({
      next: () => {
        this.busy.set(false);
        this.catalog.invalidate();
        this.zones.reload();
        this.messages.add({
          severity: 'success',
          summary: `${this.name().trim()} guardada`,
          life: 2500,
        });
        this.closed.emit();
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.busy.set(false);
      },
    });
  }

  protected archive(): void {
    const id = this.resourceId();

    if (!id || this.loadError()) return;

    this.confirmation.confirm({
      header: `Dar de baja ${this.title()}`,
      message:
        'Deja de ofrecerse en las reservas y en tu página. Sus reservas pasadas se conservan. ¿Continuar?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Dar de baja',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () =>
        this.api.archive(id).subscribe({
          next: () => {
            this.catalog.invalidate();
            this.messages.add({
              severity: 'success',
              summary: `${this.title()} se dio de baja`,
              life: 2500,
            });
            this.closed.emit();
          },
          error: (error: ApiError) => this.error.set(error),
        }),
    });
  }

  protected errorText(error: ApiError): string {
    return errorMessage(error);
  }

  private load(id: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.loadError.set(null);

    // El del restaurante, para cuando la mesa no esté en una zona con horario.
    this.business.openingHours().subscribe({
      next: (hours) => this.restaurantHours.set(hours),
      error: () => this.restaurantHours.set(null),
    });

    this.api.get(id).subscribe({
      next: (table) => {
        this.title.set(table.name);
        this.name.set(table.name);
        this.zoneId.set(table.zone?.id ?? null);
        this.capacity.set(table.capacity);
        this.serviceIds.set(table.serviceIds);
        this.infoChanges.markSaved();
        this.servicesChanges.markSaved();
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        this.loadError.set(error);
        this.loading.set(false);
      },
    });
  }

  private infoPayload() {
    return {
      name: this.name().trim(),
      zoneId: this.zoneId(),
      capacity: this.capacity(),
    };
  }
}
