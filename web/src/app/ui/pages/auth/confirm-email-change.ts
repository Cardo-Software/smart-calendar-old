import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import { type ApiError } from '../../../common/api-error';
import { errorMessage } from '../../../common/labels';
import { AuthService } from '../../../data/auth/auth.service';
import { AuthStore } from '../../../data/auth/auth.store';
import { BrandLogo } from '../../shared/atoms';

/**
 * Destino del enlace que llega al correo nuevo del dueño. Hace el cambio con
 * un POST (un GET no cambia nada, así los escáneres de enlaces no lo gastan).
 * No abre sesión: se entra con la misma contraseña de siempre.
 */
@Component({
  selector: 'app-confirm-email-change',
  imports: [RouterLink, ButtonModule, MessageModule, ProgressSpinnerModule, BrandLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-dvh flex-col">
      <header class="mx-auto flex w-full max-w-md items-center px-4 py-4">
        <app-brand-logo />
      </header>

      <main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        <section class="sc-card flex flex-col gap-5 p-6 sm:p-8">
          <div>
            <h1 class="text-ink-500 text-2xl font-bold tracking-tight">Cambiar mi correo</h1>
            <p class="text-ink-300 mt-1 text-sm">El correo con el que entras a tu panel.</p>
          </div>

          @if (!token()) {
            <p-message
              severity="error"
              text="El enlace está incompleto. Ábrelo tal cual viene en el correo."
            />
            <p-button [routerLink]="nextLink()" [label]="nextLabel()" styleClass="w-full" />
          } @else if (errorText(); as text) {
            <p-message severity="error" [text]="text" />
            <p-button [routerLink]="nextLink()" [label]="nextLabel()" styleClass="w-full" />
          } @else if (newEmail(); as email) {
            <p-message
              severity="success"
              [text]="
                'Listo. Desde ahora inicias sesión con ' + email + ', con tu misma contraseña.'
              "
            />
            <p-button [routerLink]="nextLink()" [label]="nextLabel()" styleClass="w-full" />
          } @else {
            <div class="flex items-center justify-center gap-3 py-4">
              <p-progress-spinner
                strokeWidth="5"
                [style]="{ width: '1.75rem', height: '1.75rem' }"
                ariaLabel="Cambiando tu correo"
              />
              <span class="text-ink-400 text-sm">Cambiando tu correo…</span>
            </div>
          }
        </section>
      </main>
    </div>
  `,
})
export class ConfirmEmailChangePage implements OnInit {
  /** Query param `?token=` del enlace del correo. */
  readonly token = input<string | undefined>();

  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);

  protected readonly newEmail = signal<string | null>(null);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly errorText = computed(() => {
    const error = this.error();
    // Un token mal copiado no pasa la validación: para quien abre el enlace
    // es lo mismo que uno caducado.
    return error
      ? errorMessage(
          error.code === 'VALIDATION_FAILED' ? { ...error, code: 'EMAIL_CHANGE_INVALID' } : error,
        )
      : null;
  });

  /** Con el panel abierto en este navegador se vuelve a él; si no, a entrar. */
  protected readonly nextLink = computed(() => (this.auth.isStaff() ? '/admin/negocio' : '/login'));
  protected readonly nextLabel = computed(() =>
    this.auth.isStaff() ? 'Volver a Mi negocio' : 'Iniciar sesión',
  );

  ngOnInit(): void {
    const token = this.token();
    if (!token) return;

    this.api.confirmEmailChange(token).subscribe({
      next: ({ accountId, email }) => {
        // Si la sesión abierta aquí es la de esa cuenta, que lo vea ya.
        if (this.auth.user()?.id === accountId) {
          this.auth.patchUser({ email });
        }
        this.newEmail.set(email);
      },
      error: (error: ApiError) => this.error.set(error),
    });
  }
}
