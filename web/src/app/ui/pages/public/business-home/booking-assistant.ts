import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { Subscription } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';

import type { ApiError } from '../../../../common/api-error';
import { capitalize, formatDateTime, formatTime } from '../../../../common/dates';
import { errorMessage } from '../../../../common/labels';
import type { Booking } from '../../../../core/domain/bookings/bookings.models';
import {
  MAX_ASSISTANT_QUESTION,
  type BookingAssistantExchange,
  type BookingProposal,
} from '../../../../core/domain/me/booking-assistant.models';
import { MeService } from '../../../../data/me/me.service';

/**
 * Chat del cliente con el asistente de reservas (IA). Contesta dudas del
 * negocio y deja reservas listas para confirmar con un botón; confirmar no
 * gasta pregunta. La conversación vive en la API, no aquí.
 */
@Component({
  selector: 'app-booking-assistant',
  imports: [FormsModule, RouterLink, ButtonModule, MessageModule, TextareaModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booking-assistant.html',
})
export class BookingAssistant {
  private readonly api = inject(MeService);
  private readonly injector = inject(Injector);
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  readonly slug = input.required<string>();
  readonly businessName = input.required<string>();
  /** El visitante tiene sesión de cliente en este negocio. */
  readonly signedIn = input.required<boolean>();

  /** Confirmó una reserva propuesta: la página muestra lo mismo que el formulario. */
  readonly booked = output<Booking>();

  protected readonly loading = signal(false);
  /** Ya llegó el cupo del mes: antes de eso no se sabe si quedan preguntas. */
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<ApiError | null>(null);
  protected readonly available = signal(true);
  protected readonly limit = signal(0);
  protected readonly remaining = signal(0);
  protected readonly exchanges = signal<BookingAssistantExchange[]>([]);
  /** La pregunta que está contestando el asistente. */
  protected readonly pending = signal<string | null>(null);
  protected readonly text = signal('');
  protected readonly error = signal<ApiError | null>(null);
  /** Propuesta que se está confirmando, por id de la respuesta. */
  protected readonly confirming = signal<string | null>(null);
  protected readonly confirmError = signal<{ id: string; error: ApiError } | null>(null);
  /** Propuestas ya confirmadas en esta visita. */
  protected readonly confirmed = signal<Record<string, Booking>>({});

  protected readonly maxText = MAX_ASSISTANT_QUESTION;
  protected readonly busy = computed(() => this.pending() !== null);
  protected readonly spent = computed(() => this.loaded() && this.remaining() <= 0);
  protected readonly canSend = computed(
    () =>
      this.loaded() &&
      this.available() &&
      !this.busy() &&
      !this.spent() &&
      this.text().trim().length > 0,
  );
  protected readonly errorText = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });
  protected readonly loadErrorText = computed(() => {
    const error = this.loadError();
    return error ? errorMessage(error) : null;
  });

  protected readonly examples = [
    'Quiero reservar este viernes en la tarde',
    '¿Qué horario tienen el fin de semana?',
    '¿Cuánto cuestan y cuánto duran sus servicios?',
  ];

  private request: Subscription | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());

    effect(() => {
      if (this.signedIn()) untracked(() => this.load());
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.api.assistant().subscribe({
      next: (state) => {
        this.loading.set(false);
        this.loaded.set(true);
        this.available.set(state.available);
        this.limit.set(state.limit);
        this.remaining.set(state.remaining);
        this.exchanges.set(state.exchanges);
        this.scrollToEnd();
      },
      error: (error: ApiError) => {
        this.loading.set(false);
        this.loadError.set(error);
      },
    });
  }

  protected useExample(example: string): void {
    this.text.set(example);
    this.box()?.nativeElement.focus();
  }

  /** Enter envía; Shift + Enter, salto de línea. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.send();
    }
  }

  protected send(): void {
    const text = this.text().trim().slice(0, MAX_ASSISTANT_QUESTION);
    if (!text || !this.canSend()) return;

    this.text.set('');
    // Por si el texto llegó y se envió antes de que la vista lo viera: así
    // ngModel no se queda con lo escrito en la caja.
    const box = this.box()?.nativeElement;
    if (box) box.value = '';
    this.pending.set(text);
    this.error.set(null);
    this.scrollToEnd();

    this.request = this.api.askAssistant(text).subscribe({
      next: (reply) => {
        this.pending.set(null);
        this.limit.set(reply.limit);
        this.remaining.set(reply.remaining);
        this.exchanges.update((list) => [...list, reply.exchange]);
        this.scrollToEnd();
      },
      error: (error: ApiError) => {
        this.pending.set(null);
        this.error.set(error);
        if (error.code === 'BOOKING_ASSISTANT_LIMIT_REACHED') this.remaining.set(0);
        if (error.code === 'BOOKING_ASSISTANT_UNAVAILABLE') this.available.set(false);
        // No se contó: la pregunta vuelve a la caja para reintentar.
        this.text.set(text);
        this.scrollToEnd();
      },
    });
  }

  protected confirm(exchange: BookingAssistantExchange): void {
    const proposal = exchange.proposal;
    if (!proposal || this.confirming()) return;

    this.confirming.set(exchange.id);
    this.confirmError.set(null);

    this.api
      .book({
        resourceId: proposal.resourceId,
        serviceId: proposal.serviceId,
        date: proposal.date,
        startTime: proposal.startTime,
        partySize: proposal.partySize ?? undefined,
        notes: proposal.notes,
      })
      .subscribe({
        next: (booking) => {
          this.confirming.set(null);
          this.confirmed.update((map) => ({ ...map, [exchange.id]: booking }));
          this.booked.emit(booking);
        },
        error: (error: ApiError) => {
          this.confirming.set(null);
          this.confirmError.set({ id: exchange.id, error });
        },
      });
  }

  protected when(proposal: BookingProposal): string {
    return `${capitalize(formatDateTime(proposal.date, proposal.startTime))} – ${formatTime(proposal.endTime)}`;
  }

  protected details(proposal: BookingProposal): string {
    return [
      proposal.serviceName,
      proposal.resourceName,
      proposal.partySize ? `${proposal.partySize} personas` : null,
      proposal.price !== null ? `$${proposal.price}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  protected confirmErrorFor(id: string): string | null {
    const failure = this.confirmError();
    return failure?.id === id ? errorMessage(failure.error) : null;
  }

  private scrollToEnd(): void {
    afterNextRender(
      () => {
        const box = this.scroller()?.nativeElement;
        if (box) box.scrollTop = box.scrollHeight;
      },
      { injector: this.injector },
    );
  }
}
