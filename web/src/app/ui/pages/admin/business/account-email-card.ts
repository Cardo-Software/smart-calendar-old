import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { AuthService } from '../../../../data/auth/auth.service';
import { AuthStore } from '../../../../data/auth/auth.store';

/** Lo justo para no mandar un enlace a algo que no es un correo. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * El correo con el que el dueño entra al panel y le llegan los avisos de sus
 * citas. No es el de contacto del negocio: ése lo ven los clientes y se
 * guarda con los demás datos. Cambiarlo pide la contraseña (si la cuenta
 * tiene una) y no se hace hasta abrir el enlace que llega al correo nuevo.
 */
@Component({
  selector: 'app-account-email-card',
  imports: [FormsModule, ButtonModule, InputTextModule, MessageModule, PasswordModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sc-card flex flex-col gap-4 p-5 md:p-6">
      <div>
        <h2 class="text-ink-500 font-bold">Correo para iniciar sesión</h2>
        <p class="text-ink-300 text-sm">
          Con él entras a tu panel y te llegan los avisos de tus citas. Tus clientes no lo ven.
        </p>
      </div>

      @if (sentTo(); as email) {
        <p-message
          severity="info"
          [text]="
            'Te mandamos un enlace a ' +
            email +
            '. Ábrelo para terminar el cambio; mientras, sigues entrando con ' +
            current() +
            '.'
          "
        />
        <div class="flex justify-end">
          <p-button label="Usar otro correo" [text]="true" (onClick)="restart()" />
        </div>
      } @else if (!editing()) {
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-ink-500 min-w-0 font-semibold break-all">{{ current() }}</p>
          <p-button label="Cambiar correo" [outlined]="true" (onClick)="editing.set(true)" />
        </div>
      } @else {
        <form class="flex flex-col gap-4" (ngSubmit)="submit()">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label for="ac-email">Correo nuevo</label>
              <input
                pInputText
                id="ac-email"
                name="newEmail"
                type="email"
                class="w-full"
                autocomplete="email"
                [ngModel]="newEmail()"
                (ngModelChange)="newEmail.set($event)"
              />
            </div>
            @if (hasPassword()) {
              <div class="flex flex-col gap-1.5">
                <label for="ac-password">Tu contraseña</label>
                <p-password
                  inputId="ac-password"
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
          </div>
          <p class="text-ink-300 text-xs">
            Te mandaremos un enlace al correo nuevo. Hasta que lo abras, sigues entrando con
            {{ current() }}.
          </p>
          @if (errorText(); as text) {
            <p-message severity="error" [text]="text" />
          }
          <div class="flex justify-end gap-2">
            <p-button type="button" label="Cancelar" [text]="true" (onClick)="cancel()" />
            <p-button
              type="submit"
              label="Mandar enlace"
              [loading]="busy()"
              [disabled]="!canSubmit()"
            />
          </div>
        </form>
      }
    </section>
  `,
})
export class AccountEmailCard {
  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);

  protected readonly current = computed(() => this.auth.user()?.email ?? '');
  /** Las sesiones guardadas antes del código no lo traen: entonces todas tenían. */
  protected readonly hasPassword = computed(() => this.auth.user()?.hasPassword ?? true);
  protected readonly editing = signal(false);
  protected readonly newEmail = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly sentTo = signal<string | null>(null);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly canSubmit = computed(() => {
    const email = this.newEmail().trim().toLowerCase();
    return (
      EMAIL_PATTERN.test(email) &&
      email !== this.current().toLowerCase() &&
      (!this.hasPassword() || this.password().length > 0) &&
      !this.busy()
    );
  });

  /** Los textos generales hablan de iniciar sesión; aquí ya se está dentro. */
  protected readonly errorText = computed(() => {
    const error = this.error();
    if (!error) return null;

    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        return 'La contraseña no es correcta.';
      case 'ACCOUNT_EMAIL_TAKEN':
        return 'Ya hay otra cuenta con ese correo. Usa uno distinto.';
      case 'VALIDATION_FAILED':
        return 'Revisa que el correo esté bien escrito.';
      default:
        return errorMessage(error);
    }
  });

  protected submit(): void {
    if (!this.canSubmit()) return;

    this.busy.set(true);
    this.error.set(null);

    this.api
      .requestEmailChange(this.newEmail().trim(), this.hasPassword() ? this.password() : undefined)
      .subscribe({
        next: ({ email }) => {
          this.busy.set(false);
          this.password.set('');
          this.editing.set(false);
          this.sentTo.set(email);
        },
        error: (error: ApiError) => {
          this.busy.set(false);
          this.error.set(error);
        },
      });
  }

  protected cancel(): void {
    this.editing.set(false);
    this.newEmail.set('');
    this.password.set('');
    this.error.set(null);
  }

  protected restart(): void {
    this.sentTo.set(null);
    this.newEmail.set('');
    this.editing.set(true);
  }
}
