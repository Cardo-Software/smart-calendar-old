import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { AuthService } from '../../../../data/auth/auth.service';
import { AuthStore } from '../../../../data/auth/auth.store';
import { PublicBusinessStore } from '../../../../data/public/public-business.store';

/**
 * Destino del enlace que confirma eliminar la cuenta de un cliente. Borrar
 * no ocurre al abrir la página sino con el botón: un escáner de enlaces del
 * correo no debe poder borrar a nadie.
 */
@Component({
  selector: 'app-client-delete-account',
  imports: [RouterLink, ButtonModule, MessageModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-md">
      <section class="sc-card flex flex-col gap-5 p-6 sm:p-8">
        <div>
          <h1 class="text-ink-500 text-2xl font-bold tracking-tight">Eliminar mi cuenta</h1>
          <p class="text-ink-300 mt-1 text-sm">
            Tu cuenta de cliente en {{ store.business()?.name ?? '' }}.
          </p>
        </div>

        @if (!token()) {
          <p-message
            severity="error"
            text="El enlace está incompleto. Ábrelo tal cual viene en el correo."
          />
        } @else if (done()) {
          <p-message
            severity="success"
            text="Tu cuenta se eliminó. Tus citas próximas quedaron canceladas."
          />
          <p-button
            [routerLink]="['/n', slug()]"
            label="Volver al negocio"
            [outlined]="true"
            styleClass="w-full"
          />
        } @else {
          <p class="text-ink-400 text-sm">
            Se borrarán tu nombre, tu teléfono y tu correo en este negocio, y se cancelarán tus
            citas próximas.
          </p>
          <p class="text-sm font-semibold text-red-700">No se puede deshacer.</p>

          @if (errorText(); as text) {
            <p-message severity="error" [text]="text" />
          }

          <p-button
            label="Eliminar mi cuenta"
            severity="danger"
            styleClass="w-full"
            [loading]="submitting()"
            (onClick)="confirm()"
          />
          <p-button
            [routerLink]="['/n', slug()]"
            label="No, conservar mi cuenta"
            [text]="true"
            styleClass="w-full"
          />
        }
      </section>
    </div>
  `,
})
export class ClientDeleteAccountPage {
  readonly slug = input.required<string>();
  /** Query param `?token=` del enlace del correo. */
  readonly token = input<string | undefined>();

  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);
  protected readonly store = inject(PublicBusinessStore);

  protected readonly submitting = signal(false);
  protected readonly done = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly errorText = computed(() => {
    const error = this.error();
    // Un token mal copiado no pasa la validación: para quien abre el enlace
    // es lo mismo que uno caducado.
    return error
      ? errorMessage(
          error.code === 'VALIDATION_FAILED'
            ? { ...error, code: 'ACCOUNT_DELETION_INVALID' }
            : error,
        )
      : null;
  });

  protected confirm(): void {
    const token = this.token();
    if (!token || this.submitting()) return;

    this.submitting.set(true);
    this.error.set(null);

    this.api.confirmClientDeletion(this.slug(), token).subscribe({
      next: () => {
        this.submitting.set(false);
        this.done.set(true);
        // Sus sesiones ya se revocaron en el servidor; aquí sólo se olvida.
        if (this.auth.isClient()) {
          this.auth.clear();
        }
      },
      error: (error: ApiError) => {
        this.submitting.set(false);
        this.error.set(error);
      },
    });
  }
}
