import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { type ApiError } from '../../../common/api-error';
import { errorMessage } from '../../../common/labels';
import { revealErrors } from '../../../common/validation';
import type { AuthSession } from '../../../core/domain/auth/auth.models';
import { AuthService } from '../../../data/auth/auth.service';
import { AuthStore } from '../../../data/auth/auth.store';
import { BrandLogo } from '../../shared/atoms';
import { OtpStep } from '../../shared/organisms';

/** Lo normal es entrar con el código; la contraseña es para quien se puso una. */
type LoginMode = 'code' | 'password';

/**
 * Login de las cuentas que administran un negocio: el correo y un código que
 * llega a él. Quien se puso contraseña desde Mi negocio puede usarla.
 */
@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MessageModule,
    PasswordModule,
    BrandLogo,
    OtpStep,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-dvh flex-col">
      <header class="mx-auto flex w-full max-w-md items-center justify-between px-4 py-4">
        <app-brand-logo />
        <a
          routerLink="/registrar-negocio"
          class="text-ink-400 hover:text-ink-500 text-sm font-semibold no-underline"
          >Crear mi negocio</a
        >
      </header>

      <main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        @if (codeSentTo(); as sentEmail) {
          <section class="sc-card flex flex-col gap-4 p-6 sm:p-8">
            <app-otp-step [email]="sentEmail" (verified)="onVerified($event)" />
            <p-button
              label="Usar otro correo"
              [text]="true"
              styleClass="w-full"
              (onClick)="codeSentTo.set(null)"
            />
          </section>
        } @else {
          <form
            #form="ngForm"
            class="sc-card flex flex-col gap-5 p-6 sm:p-8"
            (ngSubmit)="submit(form)"
          >
            <div>
              <h1 class="text-ink-500 text-2xl font-bold tracking-tight">Entra a tu panel</h1>
              <p class="text-ink-300 mt-1 text-sm">
                @if (mode() === 'code') {
                  Con el correo con el que registraste tu negocio. Te mandamos un código.
                } @else {
                  Con tu correo y la contraseña que te pusiste.
                }
              </p>
            </div>

            @if (razon() === 'expiro') {
              <p-message severity="warn" text="Tu sesión expiró. Vuelve a entrar." />
            }

            <div class="flex flex-col gap-1.5">
              <label for="login-email">Correo electrónico</label>
              <input
                pInputText
                id="login-email"
                name="email"
                type="email"
                class="w-full"
                autocomplete="email"
                required
                email
                #emailField="ngModel"
                [ngModel]="email()"
                (ngModelChange)="email.set($event)"
              />
              @if (emailField.invalid && emailField.touched) {
                <p class="text-xs text-red-600">Escribe un correo válido.</p>
              }
            </div>

            @if (mode() === 'password') {
              <div class="flex flex-col gap-1.5">
                <label for="login-password">Contraseña</label>
                <p-password
                  inputId="login-password"
                  name="password"
                  [ngModel]="password()"
                  (ngModelChange)="password.set($event)"
                  [toggleMask]="true"
                  [feedback]="false"
                  styleClass="w-full"
                  inputStyleClass="w-full"
                  autocomplete="current-password"
                  required
                  #passwordField="ngModel"
                />
                @if (passwordField.invalid && passwordField.touched) {
                  <p class="text-xs text-red-600">Escribe tu contraseña.</p>
                }
              </div>
            }

            @if (errorKey(); as key) {
              <p-message severity="error" [text]="key" />
            }

            <p-button
              type="submit"
              [label]="mode() === 'code' ? 'Enviarme un código' : 'Iniciar sesión'"
              [loading]="submitting()"
              styleClass="w-full"
            />

            <p-button
              [label]="mode() === 'code' ? 'Entrar con contraseña' : 'Entrar con un código'"
              [text]="true"
              styleClass="w-full"
              (onClick)="switchMode()"
            />

            <p class="text-ink-300 text-center text-xs">
              ¿Eres cliente de un negocio? Entra desde la página del negocio
              (smartcalendar.lol/n/…).
            </p>
          </form>
        }
      </main>
    </div>
  `,
})
export class LoginPage {
  readonly returnUrl = input<string | undefined>();
  readonly razon = input<string | undefined>();

  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly mode = signal<LoginMode>('code');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly submitting = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  /** A dónde salió el código: con él la pantalla pasa a pedirlo. */
  protected readonly codeSentTo = signal<string | null>(null);

  protected readonly errorKey = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });

  protected switchMode(): void {
    this.mode.update((mode) => (mode === 'code' ? 'password' : 'code'));
    this.error.set(null);
  }

  protected submit(form: NgForm): void {
    if (this.submitting() || !revealErrors(form)) return;

    if (this.mode() === 'code') {
      this.sendCode();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    this.api.loginAccount({ email: this.email().trim(), password: this.password() }).subscribe({
      next: (session) => this.onVerified(session),
      error: (error: ApiError) => {
        this.submitting.set(false);

        // Contraseña bien, correo sin confirmar: el código lo confirma.
        if (error.code === 'EMAIL_NOT_VERIFIED') {
          this.sendCode();
          return;
        }

        this.error.set(error);
      },
    });
  }

  protected onVerified(session: AuthSession): void {
    this.auth.setSession(session);
    const target = this.returnUrl();
    void this.router.navigateByUrl(target?.startsWith('/admin') ? target : '/admin');
  }

  private sendCode(): void {
    const email = this.email().trim();
    this.submitting.set(true);
    this.error.set(null);

    // Responde igual exista la cuenta o no: se pasa siempre a pedir el código.
    this.api.requestCode(email).subscribe({
      next: () => {
        this.submitting.set(false);
        this.codeSentTo.set(email);
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.submitting.set(false);
      },
    });
  }
}
