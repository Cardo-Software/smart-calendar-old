import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  IonButton,
  IonDatetime,
  IonIcon,
  IonNote,
  IonSearchbar,
} from '@ionic/angular/standalone';
import type {
  DatetimeCustomEvent,
  SearchbarCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronBackOutline,
  chevronForwardOutline,
  informationCircleOutline,
  personOutline,
} from 'ionicons/icons';

import { AgendaApi } from '../../../api/agenda.api';
import { apiErrorMessage } from '../../../api/api-error.types';
import { AvailabilityApi } from '../../../api/availability.api';
import type { AvailabilitySlot } from '../../../api/availability.types';
import type { Booking } from '../../../api/bookings.types';
import { ClientsApi } from '../../../api/clients.api';
import type { Client } from '../../../api/clients.types';
import { ResourcesApi } from '../../../api/resources.api';
import type { Resource } from '../../../api/resources.types';
import { ServicesApi } from '../../../api/services.api';
import type { Service } from '../../../api/services.types';
import { BarberPickerComponent } from '../../../shared/components/barber-picker.component';
import { CapacityStepperComponent } from '../../../shared/components/capacity-stepper.component';
import { ServicePickerComponent } from '../../../shared/components/service-picker.component';
import { SkeletonComponent } from '../../../shared/components/skeleton.component';
import { SlotPickerComponent } from '../../../shared/components/slot-picker.component';
import { businessVertical } from '../../../shared/utils/business-verticals';
import { today } from '../../../shared/utils/calendar-day';
import { SessionService } from '../../../core/services/session.service';

/**
 * Los pasos, en el orden en que se recorren: como la reserva del cliente,
 * primero a qué viene y después con quién. Un restaurante pregunta además,
 * antes que nada de eso, para cuántas personas es: decide qué mesas sirven.
 */
type Step = 'cliente' | 'personas' | 'servicio' | 'recurso' | 'horario';

const STEPS: Step[] = ['cliente', 'servicio', 'recurso', 'horario'];
const TABLE_STEPS: Step[] = ['cliente', 'personas', 'servicio', 'recurso', 'horario'];

/** Lo habitual en una mesa: se empieza ahí y se ajusta. */
const DEFAULT_PARTY_SIZE = 2;

/**
 * Agendar desde el mostrador. Es el mismo recorrido que el del cliente con un
 * paso más por delante: para quién es la cita.
 *
 * Ese primer paso sólo elige entre los que ya tienen ficha. El panel no da de
 * alta clientes —una ficha nace cuando alguien se registra en la app, y así
 * nadie se queda con la cuenta de otro—, de modo que a quien llama sin ficha
 * se le pide que se registre antes.
 *
 * El componente se ocupa de sus propias llamadas —en lugar de recibirlo todo
 * de la agenda— porque cada paso depende del anterior y no hay nada de este
 * estado que la agenda necesite mientras se rellena.
 */
@Component({
  selector: 'app-new-appointment',
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonDatetime,
    IonIcon,
    IonNote,
    IonSearchbar,
    BarberPickerComponent,
    CapacityStepperComponent,
    ServicePickerComponent,
    SkeletonComponent,
    SlotPickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './new-appointment.component.html',
  styleUrls: ['./new-appointment.component.scss'],
})
export class NewAppointmentComponent {
  private readonly agendaApi = inject(AgendaApi);
  private readonly availabilityApi = inject(AvailabilityApi);
  private readonly session = inject(SessionService);
  private readonly resourcesApi = inject(ResourcesApi);
  private readonly clientsApi = inject(ClientsApi);
  private readonly servicesApi = inject(ServicesApi);

  readonly created = output<Booking>();

  readonly today = today();

  readonly step = signal<Step>('cliente');
  readonly clients = signal<Client[]>([]);
  readonly resources = signal<Resource[]>([]);
  /** El catálogo entero; se ofrece lo que alguien da. */
  private readonly catalogue = signal<Service[]>([]);
  readonly slots = signal<AvailabilitySlot[]>([]);

  readonly client = signal<Client | null>(null);
  readonly resource = signal<Resource | null>(null);
  readonly service = signal<Service | null>(null);
  readonly date = signal(this.today);

  readonly isSearching = signal(true);
  readonly isLoading = signal(false);
  readonly isLoadingSlots = signal(false);
  /** La hora que se está reservando: la rejilla la marca y bloquea las demás. */
  readonly pendingStartTime = signal<string | null>(null);
  readonly isSubmitting = computed(() => this.pendingStartTime() !== null);
  readonly errorMessage = signal<string | null>(null);

  /** Restaurante: sus recursos son mesas y la reserva lleva comensales. */
  readonly asksPartySize = computed(
    () =>
      businessVertical(this.session.business()?.type).resourceKind === 'TABLE',
  );
  readonly partySize = new FormControl<number | null>(DEFAULT_PARTY_SIZE);
  /** El número del stepper como señal, para filtrar mesas al cambiarlo. */
  readonly partySizeValue = toSignal(this.partySize.valueChanges, {
    initialValue: this.partySize.value,
  });
  /** No se puede pedir más de lo que cabe en la mesa más grande. */
  readonly maxPartySize = computed(() => {
    const capacities = this.resources()
      .map((resource) => resource.capacity ?? 0)
      .filter((capacity) => capacity > 0);

    return capacities.length > 0 ? Math.max(...capacities) : 500;
  });

  private readonly steps = computed(() =>
    this.asksPartySize() ? TABLE_STEPS : STEPS,
  );

  readonly canGoBack = computed(() => this.step() !== 'cliente');

  /**
   * Lo ya elegido en este paso, si se volvió a él con la flecha: se puede
   * seguir con eso sin elegirlo otra vez. En el horario no hay "seguir": la
   * hora es la que crea la cita.
   */
  readonly forwardChoice = computed(() => {
    switch (this.step()) {
      case 'cliente':
        return this.client()?.name ?? null;
      case 'servicio':
        return this.service()?.name ?? null;
      case 'recurso':
        return this.resource()?.name ?? null;
      default:
        return null;
    }
  });

  /** Los servicios que alguien da: uno sin nadie no se puede reservar. */
  readonly services = computed(() =>
    this.catalogue().filter((service) => service.resourceIds.length > 0),
  );

  /**
   * Quién da el servicio elegido: lo único que el backend aceptará. En un
   * restaurante, además, sólo las mesas donde caben los comensales.
   */
  readonly candidates = computed(() => {
    const service = this.service();
    const party = this.asksPartySize() ? this.partySizeValue() : null;

    return service
      ? this.resources().filter(
          (resource) =>
            service.resourceIds.includes(resource.id) &&
            (!party || resource.capacity === null || resource.capacity >= party),
        )
      : [];
  });

  constructor() {
    addIcons({
      chevronBackOutline,
      chevronForwardOutline,
      informationCircleOutline,
      personOutline,
    });
    this.searchClients('');
  }

  searchClients(term: string): void {
    this.isSearching.set(true);

    this.clientsApi.list({ search: term || undefined }).subscribe({
      next: (clients) => {
        this.clients.set(clients);
        this.isSearching.set(false);
      },
      error: (error: unknown) => {
        this.isSearching.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  onSearch(event: SearchbarCustomEvent): void {
    this.searchClients(event.detail.value ?? '');
  }

  chooseClient(client: Client): void {
    this.client.set(client);

    if (this.asksPartySize()) {
      // Las mesas dicen hasta cuántos se puede pedir.
      this.step.set('personas');
      this.loadResources();
      return;
    }

    this.step.set('servicio');
    this.loadCatalogue();
  }

  /** Con los comensales puestos, a elegir el servicio. */
  confirmPartySize(): void {
    const party = this.partySize.value;

    if (!party) {
      this.partySize.markAsTouched();
      return;
    }

    // La mesa elegida antes puede haberse quedado chica.
    const table = this.resource();
    if (table?.capacity && table.capacity < party) {
      this.resource.set(null);
      this.slots.set([]);
    }

    this.step.set('servicio');
    this.loadCatalogue();
  }

  /** Otro servicio suelta a quien lo daba; el mismo lo conserva. */
  chooseService(service: Service): void {
    if (this.service()?.id !== service.id) {
      this.resource.set(null);
      this.slots.set([]);
    }

    this.service.set(service);
    this.step.set('recurso');
    this.loadResources();
  }

  /** Otra persona vuelve al día de hoy; la misma conserva el día que se miraba. */
  chooseResource(resource: Resource): void {
    if (this.resource()?.id !== resource.id) {
      this.date.set(this.today);
    }

    this.resource.set(resource);
    this.step.set('horario');
    this.loadSlots();
  }

  /** "Seguir con…": adelante con lo que ya estaba elegido en este paso. */
  forward(): void {
    const client = this.client();
    const service = this.service();
    const resource = this.resource();

    switch (this.step()) {
      case 'cliente':
        if (client) this.chooseClient(client);
        break;
      case 'servicio':
        if (service) this.chooseService(service);
        break;
      case 'recurso':
        if (resource) this.chooseResource(resource);
        break;
    }
  }

  changeDate(event: DatetimeCustomEvent): void {
    const value = event.detail.value;
    const picked = Array.isArray(value) ? value[0] : value;
    const day = picked?.slice(0, 10);

    if (!day || day === this.date()) {
      return;
    }

    this.date.set(day);
    this.loadSlots();
  }

  chooseSlot(slot: AvailabilitySlot): void {
    const client = this.client();
    const resource = this.resource();
    const service = this.service();

    if (!client || !resource || !service || this.isSubmitting()) {
      return;
    }

    this.pendingStartTime.set(slot.startTime);
    this.errorMessage.set(null);

    this.agendaApi
      .create({
        clientId: client.id,
        resourceId: resource.id,
        serviceId: service.id,
        date: this.date(),
        startTime: slot.startTime,
        partySize: this.partySizeForRequest(),
      })
      .subscribe({
        next: (booking) => {
          this.pendingStartTime.set(null);
          this.created.emit(booking);
        },
        error: (error: unknown) => {
          this.pendingStartTime.set(null);
          this.errorMessage.set(apiErrorMessage(error));
          // El motivo habitual es que esa hora acaba de ocuparse, así que se
          // vuelve a elegir sobre la disponibilidad recién consultada.
          this.loadSlots();
        },
      });
  }

  back(): void {
    const steps = this.steps();
    const index = steps.indexOf(this.step());

    this.errorMessage.set(null);
    this.step.set(steps[Math.max(index - 1, 0)]);
  }

  /** Sólo un restaurante manda comensales; al resto el backend los ignora. */
  private partySizeForRequest(): number | undefined {
    return this.asksPartySize() ? (this.partySize.value ?? undefined) : undefined;
  }

  private loadResources(): void {
    if (this.resources().length > 0) {
      return;
    }

    this.isLoading.set(true);

    this.resourcesApi.list().subscribe({
      next: (resources) => {
        this.resources.set(resources);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /** El catálogo no cambia durante el alta: se pide una vez. */
  private loadCatalogue(): void {
    if (this.catalogue().length > 0) {
      return;
    }

    this.isLoading.set(true);

    this.servicesApi.list().subscribe({
      next: (services) => {
        this.catalogue.set(services);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private loadSlots(): void {
    const resource = this.resource();
    const service = this.service();

    if (!resource || !service) {
      return;
    }

    this.isLoadingSlots.set(true);

    this.availabilityApi
      .get(this.session.business()?.slug ?? '', resource.id, {
        date: this.date(),
        serviceId: service.id,
        partySize: this.partySizeForRequest(),
      })
      .subscribe({
        next: (availability) => {
          this.slots.set(availability.slots);
          this.isLoadingSlots.set(false);
        },
        error: (error: unknown) => {
          this.slots.set([]);
          this.isLoadingSlots.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }
}
