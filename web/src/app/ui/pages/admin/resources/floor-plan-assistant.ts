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
import type { Subscription } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';

import type { ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import {
  proposalSummary,
  type AssistantMessage,
  type AssistantProposal,
} from '../../../../core/domain/resources/floor-plan-assistant';
import type { FloorPlanPayload } from '../../../../core/domain/resources/floor-plans.models';
import { FloorPlansService } from '../../../../data/resources/floor-plans.service';

/** Lo más largo que acepta la API por mensaje. */
const MAX_TEXT = 2000;
/** Mensajes que acepta la API por conversación. */
const MAX_MESSAGES = 30;

/**
 * Chat con el asistente que diseña el plano (Claude). El dueño describe su
 * local; el asistente pregunta lo que falta o propone un plano completo, que
 * el editor pone en el lienzo sin guardarlo. Una conversación por plano.
 */
@Component({
  selector: 'app-floor-plan-assistant',
  imports: [FormsModule, ButtonModule, MessageModule, TextareaModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './floor-plan-assistant.html',
})
export class FloorPlanAssistant {
  private readonly api = inject(FloorPlansService);
  private readonly injector = inject(Injector);
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  readonly planId = input.required<string>();
  readonly planLabel = input.required<string>();
  /** Lo que hay en el editor ahora: el asistente parte de ahí. */
  readonly current = input.required<FloorPlanPayload>();
  /** El editor está dando de alta las mesas nuevas de una propuesta. */
  readonly applying = input(false);

  readonly apply = output<AssistantProposal>();
  readonly closed = output<void>();

  protected readonly messages = signal<AssistantMessage[]>([]);
  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  /** La propuesta que está en el lienzo, por su lugar en la conversación. */
  protected readonly appliedAt = signal<number | null>(null);

  protected readonly maxText = MAX_TEXT;
  protected readonly errorText = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });
  protected readonly full = computed(() => this.messages().length >= MAX_MESSAGES - 1);
  protected readonly canSend = computed(
    () => !this.busy() && !this.full() && this.text().trim().length > 0,
  );

  /** Para empezar con un clic: ejemplos de cómo describir el local. */
  protected readonly examples = [
    'Salón de 12 × 8 m, entrada al frente, barra al fondo a la derecha, 8 mesas de 4 y 4 de 2 junto a las ventanas',
    'Terraza de 10 × 6 m con 6 mesas redondas de 4 y plantas en las esquinas',
    'Tengo 15 mesas, la cocina al fondo y los baños a la izquierda. ¿Qué más necesitas?',
  ];

  private request: Subscription | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());

    // Otro plano, otra conversación: lo que se habló era de otro lienzo.
    effect(() => {
      this.planId();
      untracked(() => this.reset());
    });
  }

  protected summary(proposal: AssistantProposal): string {
    return proposalSummary(proposal);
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
    const text = this.text().trim().slice(0, MAX_TEXT);
    if (!text || !this.canSend()) return;

    this.text.set('');
    this.messages.update((messages) => [...messages, { role: 'user', text }]);
    this.ask();
  }

  /** Vuelve a pedir la respuesta del último mensaje que no se contestó. */
  protected retry(): void {
    if (this.busy() || this.messages().at(-1)?.role !== 'user') return;
    this.ask();
  }

  protected applyAt(index: number): void {
    const proposal = this.messages()[index]?.proposal;
    if (!proposal || this.applying()) return;

    this.appliedAt.set(index);
    this.apply.emit(proposal);
  }

  /** Empieza de cero en este plano. */
  protected restart(): void {
    this.reset();
    this.box()?.nativeElement.focus();
  }

  private reset(): void {
    this.request?.unsubscribe();
    this.request = null;
    this.messages.set([]);
    this.text.set('');
    this.busy.set(false);
    this.error.set(null);
    this.appliedAt.set(null);
  }

  private ask(): void {
    this.busy.set(true);
    this.error.set(null);
    this.scrollToEnd();

    const messages = this.messages().map(({ role, text, proposal }) => ({
      role,
      text,
      ...(proposal ? { proposal } : {}),
    }));

    this.request = this.api.ask(this.planId(), { messages, current: this.current() }).subscribe({
      next: (reply) => {
        this.busy.set(false);
        this.messages.update((list) => [
          ...list,
          { role: 'assistant', text: reply.reply, proposal: reply.proposal, issues: reply.issues },
        ]);
        this.scrollToEnd();
      },
      error: (error: ApiError) => {
        this.busy.set(false);
        this.error.set(error);
        this.scrollToEnd();
      },
    });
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
