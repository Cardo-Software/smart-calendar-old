import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { fieldErrors, type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { PHONE_PATTERN, revealErrors } from '../../../../common/validation';
import type { AuthSession } from '../../../../core/domain/auth/auth.models';
import { AuthService } from '../../../../data/auth/auth.service';
import { AuthStore } from '../../../../data/auth/auth.store';
import { PendingBookingStore } from '../../../../data/bookings/pending-booking.store';
import { PublicBusinessStore } from '../../../../data/public/public-business.store';
import { OtpStep } from '../../../shared/organisms';

/**
 * Alta del cliente dentro del negocio: nombre, teléfono y correo, sin
 * contraseña. Al enviarlo llega un código al correo y con él entra. Con
 * borrador pendiente vuelve a reservar.
 */
@Component({
  selector: 'app-client-register',
  imports: [FormsModule, RouterLink, ButtonModule, InputTextModule, MessageModule, OtpStep],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-md">
      @if (codeSentTo(); as sentEmail) {
        <section class="sc-card flex flex-col gap-4 p-6 sm:p-8">
          <app-otp-step [email]="sentEmail" [slug]="slug()" (verified)="onVerified($event)" />
          <p-button
            label="Corregir mis datos"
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
            <h1 class="text-ink-500 text-2xl font-bold tracking-tight">Crea tu cuenta</h1>
            <p class="text-ink-300 mt-1 text-sm">
              Para reservar en {{ store.business()?.name ?? '' }} y gestionar tus citas. Te mandamos
              un código a tu correo para entrar.
            </p>
          </div>

          @if (hasDraft) {
            <p-message
              severity="info"
              text="Tu horario elegido está guardado: al entrar lo retomamos."
            />
          }

          <div class="flex flex-col gap-1.5">
            <label for="cr-name">Nombre</label>
            <input
              pInputText
              id="cr-name"
              name="name"
              class="w-full"
              maxlength="120"
              autocomplete="name"
              required
              minlength="2"
              #nameField="ngModel"
              [ngModel]="name()"
              (ngModelChange)="name.set($event)"
            />
            @if (nameField.invalid && nameField.touched) {
              <p class="text-xs text-red-600">Escribe tu nombre.</p>
            }
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="cr-phone">Teléfono</label>
            <input
              pInputText
              id="cr-phone"
              name="phone"
              class="w-full"
              inputmode="tel"
              autocomplete="tel"
              required
              [pattern]="phonePattern"
              #phoneField="ngModel"
              [ngModel]="phone()"
              (ngModelChange)="phone.set($event)"
            />
            <p
              class="text-xs"
              [class]="
                fieldError()['phone'] || (phoneField.invalid && phoneField.touched)
                  ? 'text-red-600'
                  : 'text-ink-300'
              "
            >
              De 8 a 15 dígitos, para que el negocio pueda llamarte.
            </p>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="cr-email">Correo electrónico</label>
            <input
              pInputText
              id="cr-email"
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
            @if (fieldError()['email'] || (emailField.invalid && emailField.touched)) {
              <p class="text-xs text-red-600">Escribe un correo válido.</p>
            } @else {
              <p class="text-ink-300 text-xs">
                Con él entras, y te avisamos si confirman, reagendan o cancelan tu cita.
              </p>
            }
          </div>

          @if (errorKey(); as key) {
            <p-message severity="error" [text]="key" />
          }

          <p-button
            type="submit"
            label="Crear cuenta"
            [loading]="submitting()"
            styleClass="w-full"
          />

          <p class="text-ink-300 text-center text-sm">
            ¿Ya tienes cuenta?
            <a [routerLink]="['/n', slug(), 'login']" class="text-primary-700 font-semibold"
              >Iniciar sesión</a
            >
          </p>
        </form>
      }
    </div>
  `,
})
export class ClientRegisterPage {
  readonly slug = input.required<string>();

  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly pending = inject(PendingBookingStore);
  protected readonly store = inject(PublicBusinessStore);

  protected readonly hasDraft = this.pending.peek() !== null;
  protected readonly phonePattern = PHONE_PATTERN;
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly submitting = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  /** A dónde salió el código: con él la pantalla pasa a pedirlo. */
  protected readonly codeSentTo = signal<string | null>(null);

  protected readonly fieldError = computed(() => {
    const error = this.error();
    return error ? fieldErrors(error) : {};
  });
  protected readonly errorKey = computed(() => {
    const error = this.error();
    return error && error.code !== 'VALIDATION_FAILED' ? errorMessage(error) : null;
  });

  protected submit(form: NgForm): void {
    if (this.submitting() || !revealErrors(form)) return;

    this.submitting.set(true);
    this.error.set(null);

    this.api
      .registerClient(this.slug(), {
        name: this.name().trim(),
        phone: this.phone().trim(),
        email: this.email().trim(),
      })
      .subscribe({
        next: (result) => {
          this.submitting.set(false);
          this.codeSentTo.set(result.email);
        },
        error: (error: ApiError) => {
          this.error.set(error);
          this.submitting.set(false);
        },
      });
  }

  protected onVerified(session: AuthSession): void {
    this.auth.setSession(session);
    void this.router.navigateByUrl(
      this.hasDraft ? `/n/${this.slug()}` : `/n/${this.slug()}/mis-reservas`,
    );
  }
}
