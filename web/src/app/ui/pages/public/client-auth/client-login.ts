import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { revealErrors } from '../../../../common/validation';
import type { AuthSession } from '../../../../core/domain/auth/auth.models';
import { AuthService } from '../../../../data/auth/auth.service';
import { AuthStore } from '../../../../data/auth/auth.store';
import { PendingBookingStore } from '../../../../data/bookings/pending-booking.store';
import { PublicBusinessStore } from '../../../../data/public/public-business.store';
import { OtpStep } from '../../../shared/organisms';

/** Lo normal es entrar con el código; la contraseña es para quien se puso una. */
type LoginMode = 'code' | 'password';

/**
 * Login del cliente dentro de un negocio: su correo y un código que llega a
 * él. Quien se puso contraseña desde su perfil puede usarla.
 */
@Component({
  selector: 'app-client-login',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MessageModule,
    PasswordModule,
    OtpStep,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-md">
      @if (codeSentTo(); as sentEmail) {
        <section class="sc-card flex flex-col gap-4 p-6 sm:p-8">
          <app-otp-step [email]="sentEmail" [slug]="slug()" (verified)="onVerified($event)" />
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
            <h1 class="text-ink-500 text-2xl font-bold tracking-tight">Entra a tu cuenta</h1>
            <p class="text-ink-300 mt-1 text-sm">
              Tu cuenta de cliente en {{ store.business()?.name ?? '' }}.
              @if (mode() === 'code') {
                Te mandamos un código a tu correo.
              }
            </p>
          </div>

          @if (hasDraft) {
            <p-message
              severity="info"
              text="Tu horario elegido está guardado: al entrar lo retomamos."
            />
          }
          @if (razon() === 'expiro') {
            <p-message severity="warn" text="Tu sesión expiró. Vuelve a entrar." />
          }

          <div class="flex flex-col gap-1.5">
            <label for="cl-email">Correo electrónico</label>
            <input
              pInputText
              id="cl-email"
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
              <label for="cl-password">Contraseña</label>
              <p-password
                inputId="cl-password"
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

          <p class="text-ink-300 text-center text-sm">
            ¿Primera vez aquí?
            <a [routerLink]="['/n', slug(), 'registro']" class="text-primary-700 font-semibold"
              >Crear cuenta</a
            >
          </p>
        </form>
      }
    </div>
  `,
})
export class ClientLoginPage {
  readonly slug = input.required<string>();
  readonly returnUrl = input<string | undefined>();
  readonly razon = input<string | undefined>();

  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly pending = inject(PendingBookingStore);
  protected readonly store = inject(PublicBusinessStore);

  protected readonly hasDraft = this.pending.peek() !== null;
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

    this.submitting.set(true);
    this.error.set(null);
    const email = this.email().trim();

    if (this.mode() === 'code') {
      // Responde igual exista el cliente o no: se pasa siempre a pedir el código.
      this.api.requestCode(email, this.slug()).subscribe({
        next: () => {
          this.submitting.set(false);
          this.codeSentTo.set(email);
        },
        error: (error: ApiError) => {
          this.error.set(error);
          this.submitting.set(false);
        },
      });
      return;
    }

    this.api.loginClient(this.slug(), { email, password: this.password() }).subscribe({
      next: (session) => this.onVerified(session),
      error: (error: ApiError) => {
        this.error.set(error);
        this.submitting.set(false);
      },
    });
  }

  protected onVerified(session: AuthSession): void {
    this.auth.setSession(session);
    const target = this.returnUrl();
    void this.router.navigateByUrl(
      this.hasDraft
        ? `/n/${this.slug()}`
        : target?.startsWith(`/n/${this.slug()}`)
          ? target
          : `/n/${this.slug()}/mis-reservas`,
    );
  }
}
