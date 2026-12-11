import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

/**
 * Invitación a calificar al negocio en Google. La usan el aviso automático
 * tras una visita terminada y el agradecimiento al confirmar una reserva:
 * cambia el texto, no la forma.
 */
@Component({
  selector: 'app-review-prompt',
  imports: [DialogModule, ButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="visible.set($event)"
      [modal]="true"
      [draggable]="false"
      [dismissableMask]="true"
      [header]="header()"
      [style]="{ width: '24rem' }"
      [breakpoints]="{ '640px': '94vw' }"
    >
      <div class="flex flex-col items-center gap-4 text-center">
        <div class="flex gap-1 text-2xl text-amber-400">
          @for (star of stars; track star) {
            <i class="pi pi-star-fill"></i>
          }
        </div>
        @if (detail(); as detail) {
          <p class="text-ink-300 text-xs">{{ detail }}</p>
        }
        <p class="text-ink-500 text-sm">{{ message() }}</p>
        <a
          [href]="reviewUrl()"
          target="_blank"
          rel="noopener"
          class="bg-primary w-full rounded-xl px-4 py-2.5 text-center text-sm font-semibold text-white no-underline"
          (click)="visible.set(false)"
          >{{ actionLabel() }}</a
        >
        <p-button label="Quizá después" [text]="true" (onClick)="visible.set(false)" />
      </div>
    </p-dialog>
  `,
})
export class ReviewPrompt {
  readonly visible = model(false);
  readonly header = input('¿Nos dejas una reseña?');
  /** Línea pequeña de contexto: qué visita motiva la pregunta. */
  readonly detail = input<string | null>(null);
  readonly message = input('');
  readonly reviewUrl = input<string | null>(null);
  readonly actionLabel = input('Calificar en Google');

  protected readonly stars = [1, 2, 3, 4, 5];
}
