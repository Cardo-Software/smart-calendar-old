import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import type { ApiError } from '../../../../common/api-error';
import type { Booking, NextAvailableSlot } from '../../../../core/domain/bookings/bookings.models';
import { AuthStore } from '../../../../data/auth/auth.store';
import { PendingBookingStore } from '../../../../data/bookings/pending-booking.store';
import { LoyaltyStore } from '../../../../data/loyalty/loyalty.store';
import { MeService } from '../../../../data/me/me.service';
import { PublicBusinessService } from '../../../../data/public/public-business.service';
import { PublicBusinessStore } from '../../../../data/public/public-business.store';
import { AvatarInitials, EmptyState, Skeleton } from '../../../shared/atoms';
import {
  BookingForm,
  type BookingFormPreset,
  type BookingSelection,
} from '../../../shared/organisms';
import { KIND_LABELS } from '../../../../common/labels';
import { capitalize, formatDateTime, formatTime } from '../../../../common/dates';
import { BookingAssistant } from './booking-assistant';

/**
 * Página pública del negocio: portada, recursos con su próxima
 * disponibilidad y el formulario de reserva. Un visitante navega libre; al
 * confirmar se le pide cuenta y su selección espera en sessionStorage.
 */
@Component({
  selector: 'app-business-home',
  imports: [
    RouterLink,
    ButtonModule,
    DialogModule,
    AvatarInitials,
    EmptyState,
    Skeleton,
    BookingForm,
    BookingAssistant,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './business-home.html',
})
export class BusinessHomePage {
  protected readonly kindLabels = KIND_LABELS;
  protected readonly coverPlaceholder = 'business-placeholder.svg';
  readonly slug = input.required<string>();
  /** `?recurso=<id>` desde la ficha del recurso: llega preseleccionado. */
  readonly recurso = input<string | undefined>();
  /** `?servicio=<id>` desde "Canjear" en la tarjeta de sellos: llega elegido. */
  readonly servicio = input<string | undefined>();

  private readonly router = inject(Router);
  private readonly publicApi = inject(PublicBusinessService);
  private readonly meApi = inject(MeService);
  private readonly pending = inject(PendingBookingStore);
  private readonly messages = inject(MessageService);
  protected readonly auth = inject(AuthStore);
  protected readonly store = inject(PublicBusinessStore);
  private readonly loyalty = inject(LoyaltyStore);

  protected readonly selectedResourceId = signal<string | null>(null);
  /**
   * Recurso elegido con su tarjeta: el asistente no lo vuelve a preguntar.
   * Entrando por "Reservar cita" queda libre y se elige dentro del asistente.
   */
  protected readonly lockedResourceId = signal<string | null>(null);
  protected readonly nextSlots = signal<Record<string, NextAvailableSlot | null | undefined>>({});
  protected readonly preset = signal<BookingFormPreset | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<ApiError | null>(null);
  protected readonly authDialog = signal(false);
  protected readonly created = signal<Booking | null>(null);
  /** Chat con el asistente de reservas (IA). */
  protected readonly assistantOpen = signal(false);
  /** Foto de portada que no cargó: se cambia por la genérica. Otra URL se vuelve a intentar. */
  protected readonly failedPhoto = signal<string | null>(null);

  protected readonly clientHere = computed(
    () => this.auth.isClient() && this.auth.business()?.slug === this.slug(),
  );

  /**
   * Servicios con una visita gratis por canjear: su próxima reserva sale
   * gratis, y el formulario lo muestra en vez del precio.
   */
  protected readonly freeServiceIds = computed(() =>
    this.clientHere()
      ? this.loyalty
          .cards()
          .filter((card) => card.rewardsAvailable > 0)
          .map((card) => card.serviceId)
      : [],
  );

  constructor() {
    // Al entrar ya autenticado con un borrador esperando, se restaura.
    effect(() => {
      const slug = this.slug();
      untracked(() => {
        const draft = this.pending.peek();
        if (draft && draft.slug === slug && this.clientHere()) {
          this.pending.take();
          this.preset.set(draft);
          this.selectedResourceId.set(draft.resourceId);
          this.lockedResourceId.set(draft.resourceId);
        }
      });
    });

    effect(() => {
      const id = this.recurso();
      if (id) {
        untracked(() => this.selectResource(id));
      }
    });

    // Canjear la visita gratis: el formulario abre con ese servicio elegido
    // (la reserva sale gratis sola). Se espera a que el negocio esté pintado
    // para poder bajar hasta el formulario.
    effect(() => {
      const serviceId = this.servicio();
      const business = this.store.business();

      if (!serviceId || !business?.services.some((service) => service.id === serviceId)) {
        return;
      }

      untracked(() => {
        this.selectedResourceId.set(null);
        this.lockedResourceId.set(null);
        this.created.set(null);
        this.preset.set({ serviceId });
        setTimeout(() => this.scrollToBooking());
      });
    });

    // Próxima disponibilidad por recurso, best-effort, una vez cargado.
    effect(() => {
      const business = this.store.business();
      if (!business) return;

      untracked(() => {
        for (const resource of business.resources) {
          this.publicApi.nextAvailable(business.slug, resource.id).subscribe({
            next: (slot) => this.nextSlots.update((map) => ({ ...map, [resource.id]: slot })),
            error: () => this.nextSlots.update((map) => ({ ...map, [resource.id]: null })),
          });
        }
      });
    });
  }

  protected selectResource(id: string): void {
    if (!id) return;

    this.selectedResourceId.set(id);
    this.lockedResourceId.set(id);
    this.preset.set({ resourceId: id });
    this.scrollToBooking();
  }

  /** "Cambiar" en el asistente: la tarjeta se desmarca y el recurso se elige ahí. */
  protected unlockResource(): void {
    this.selectedResourceId.set(null);
    this.lockedResourceId.set(null);
    // Sin preset, el asistente no vuelve a poner el recurso que se acaba de soltar.
    this.preset.set(null);
  }

  /** Salir del asistente: ya quedó vacío, así que sólo se vuelve a la portada. */
  protected leaveBooking(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected scrollToBooking(): void {
    document
      .getElementById('booking-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected nextLabel(resourceId: string): string | null {
    const slot = this.nextSlots()[resourceId];
    if (!slot) return null;

    const [year, month, day] = slot.date.split('-').map(Number);
    const date = new Intl.DateTimeFormat('es-MX', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(new Date(year, month - 1, day));

    return `${date} · ${formatTime(slot.startTime)}`;
  }

  /** "Viernes 30 de octubre, 7:00 p. m." de la reserva recién creada. */
  protected bookedAt(booking: Booking): string {
    return capitalize(formatDateTime(booking.date, booking.startTime));
  }

  protected submit(selection: BookingSelection): void {
    if (!this.clientHere()) {
      this.pending.save({ slug: this.slug(), ...selection });
      this.authDialog.set(true);
      return;
    }

    this.submitting.set(true);
    this.submitError.set(null);

    this.meApi
      .book({
        resourceId: selection.resourceId,
        serviceId: selection.serviceId,
        date: selection.date,
        startTime: selection.startTime,
        partySize: selection.partySize,
      })
      .subscribe({
        next: (booking) => {
          this.submitting.set(false);
          this.created.set(booking);
          // La gratis ya quedó en esta cita: el formulario deja de ofrecerla.
          this.loyalty.load();
          this.messages.add({ severity: 'success', summary: '¡Reserva creada!', life: 3000 });
        },
        error: (error: ApiError) => {
          this.submitError.set(error);
          this.submitting.set(false);
        },
      });
  }

  /** Reserva confirmada desde el asistente: la página la muestra como la del formulario. */
  protected bookedWithAssistant(booking: Booking): void {
    this.created.set(booking);
    this.loyalty.load();
    this.messages.add({ severity: 'success', summary: '¡Reserva creada!', life: 3000 });
  }

  protected goToBookings(): void {
    void this.router.navigate(['/n', this.slug(), 'mis-reservas']);
  }
}
