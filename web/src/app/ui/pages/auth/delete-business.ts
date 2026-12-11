import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';

import { type ApiError } from '../../../common/api-error';
import { errorMessage } from '../../../common/labels';
import { AuthService } from '../../../data/auth/auth.service';
import { AuthStore } from '../../../data/auth/auth.store';
import { BrandLogo } from '../../shared/atoms';

/**
 * Destino del enlace que confirma eliminar un negocio. Como en la baja del
 * cliente, se borra con el botón y no al abrir la página.
 */
@Component({
  selector: 'app-delete-business',
  imports: [RouterLink, ButtonModule, MessageModule, BrandLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-dvh flex-col">
      <header class="mx-auto flex w-full max-w-md items-center px-4 py-4">
        <app-brand-logo />
      </header>

      <main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        <section class="sc-card flex flex-col gap-5 p-6 sm:p-8">
          <h1 class="text-ink-500 text-2xl font-bold tracking-tight">Eliminar mi negocio</h1>

          @if (!token()) {
            <p-message
              severity="error"
              text="El enlace está incompleto. Ábrelo tal cual viene en el correo."
            />
          } @else if (done()) {
            <p-message
              severity="success"
              text="Tu negocio se eliminó con todos sus datos. Gracias por haber usado Smart Calendar."
            />
            <p-button routerLink="/" label="Ir al inicio" [outlined]="true" styleClass="w-full" />
          } @else {
            <p class="text-ink-400 text-sm">
              Se borrarán para siempre tu página de reservas, tu agenda, tus clientes, sus citas,
              tus servicios y tu cuenta.
            </p>
            <p class="text-sm font-semibold text-red-700">No se puede deshacer.</p>

            @if (errorText(); as text) {
              <p-message severity="error" [text]="text" />
            }

            <p-button
              label="Eliminar mi negocio"
              severity="danger"
              styleClass="w-full"
              [loading]="submitting()"
              (onClick)="confirm()"
            />
            <p-button routerLink="/" label="No, conservarlo" [text]="true" styleClass="w-full" />
          }
        </section>
      </main>
    </div>
  `,
})
export class DeleteBusinessPage {
  /** Query param `?token=` del enlace del correo. */
  readonly token = input<string | undefined>();

  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);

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

    this.api.confirmBusinessDeletion(token).subscribe({
      next: () => {
        this.submitting.set(false);
        this.done.set(true);
        // El negocio ya no existe: la sesión del panel, si la había, tampoco.
        if (this.auth.isStaff()) {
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
