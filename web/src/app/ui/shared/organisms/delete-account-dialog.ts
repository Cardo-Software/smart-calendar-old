import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Observable } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { type ApiError } from '../../../common/api-error';
import { errorMessage } from '../../../common/labels';
import type { DeletionRequestResult } from '../../../core/domain/account/account.models';

/**
 * Primer paso de eliminar una cuenta: confirmar en pantalla, con la
 * contraseña si la cuenta tiene una. Lo normal es que después llegue un
 * correo con el enlace que
 * borra de verdad; si el servidor la borra en el momento (cliente sin
 * correo), avisa con `deleted`.
 */
@Component({
  selector: 'app-delete-account-dialog',
  imports: [FormsModule, ButtonModule, DialogModule, MessageModule, PasswordModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="visible.set($event)"
      [modal]="true"
      [draggable]="false"
      [header]="header()"
      [style]="{ width: '28rem' }"
      [breakpoints]="{ '640px': '94vw' }"
    >
      @if (sentTo(); as email) {
        <div class="flex flex-col items-center gap-3 py-2 text-center">
          <span
            class="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-xl text-red-700"
          >
            <i class="pi pi-envelope"></i>
          </span>
          <p class="text-ink-500 font-semibold">Revisa tu correo</p>
          <p class="text-ink-300 text-sm">
            Te mandamos un enlace a <strong class="text-ink-500">{{ email }}</strong
            >. Ábrelo para terminar; vale una hora. Si no lo abres, no se borra nada.
          </p>
          <p-button label="Entendido" styleClass="w-full" (onClick)="visible.set(false)" />
        </div>
      } @else {
        <form class="flex flex-col gap-4" (ngSubmit)="submit()">
          <p class="text-ink-400 text-sm">{{ description() }}</p>
          <p class="text-sm font-semibold text-red-700">No se puede deshacer.</p>
          @if (requiresPassword()) {
            <div class="flex flex-col gap-1.5">
              <label for="delete-password">Escribe tu contraseña para continuar</label>
              <p-password
                inputId="delete-password"
                name="password"
                [ngModel]="password()"
                (ngModelChange)="password.set($event)"
                [toggleMask]="true"
                [feedback]="false"
                styleClass="w-full"
                inputStyleClass="w-full"
                autocomplete="current-password"
              />
            </div>
          }
          @if (errorText(); as text) {
            <p-message severity="error" [text]="text" />
          }
          <div class="flex justify-end gap-2">
            <p-button
              type="button"
              label="Cancelar"
              [text]="true"
              severity="secondary"
              (onClick)="visible.set(false)"
            />
            <p-button
              type="submit"
              [label]="confirmLabel()"
              severity="danger"
              [loading]="submitting()"
              [disabled]="requiresPassword() && password().length === 0"
            />
          </div>
        </form>
      }
    </p-dialog>
  `,
})
export class DeleteAccountDialog {
  readonly visible = model(false);
  readonly header = input('Eliminar mi cuenta');
  /** Qué se borra exactamente, dicho con las palabras de quien lo pide. */
  readonly description = input.required<string>();
  readonly confirmLabel = input('Eliminar');
  /** Quien entra sólo con el código no tiene contraseña que escribir. */
  readonly requiresPassword = input(true);
  /** La llamada al API con la contraseña: `/me/delete-account` o `/business/delete-request`. */
  readonly request = input.required<(password?: string) => Observable<DeletionRequestResult>>();

  /** El servidor la borró en el momento: quien aloja cierra la sesión. */
  readonly deleted = output<void>();

  protected readonly password = signal('');
  protected readonly submitting = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly sentTo = signal<string | null>(null);

  protected readonly errorText = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });

  constructor() {
    // Cada vez que se abre empieza limpio.
    effect(() => {
      if (this.visible()) {
        untracked(() => {
          this.password.set('');
          this.error.set(null);
          this.sentTo.set(null);
        });
      }
    });
  }

  protected submit(): void {
    if ((this.requiresPassword() && !this.password()) || this.submitting()) return;

    this.submitting.set(true);
    this.error.set(null);

    this.request()(this.requiresPassword() ? this.password() : undefined).subscribe({
      next: (result) => {
        this.submitting.set(false);
        this.password.set('');

        if (result.status === 'EMAIL_SENT') {
          this.sentTo.set(result.email);
        } else {
          this.visible.set(false);
          this.deleted.emit();
        }
      },
      error: (error: ApiError) => {
        this.submitting.set(false);
        this.error.set(error);
      },
    });
  }
}
