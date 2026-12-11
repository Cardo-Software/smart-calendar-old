import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonInput,
  IonNote,
  IonSpinner,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { calendarOutline, eyeOffOutline, eyeOutline } from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { PendingBookingService } from '../../core/booking/pending-booking.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { SessionService } from '../../core/services/session.service';
import { OtpStepComponent } from './components/otp-step.component';

/** Lo normal es entrar con el código; la contraseña es para quien se puso una. */
type LoginMode = 'code' | 'password';

/**
 * La entrada del cliente dentro de su negocio: el correo y un código que
 * llega a él. Quien se puso una contraseña desde su perfil puede usarla.
 */
@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonButton,
    IonContent,
    IonIcon,
    IonInput,
    IonNote,
    IonSpinner,
    OtpStepComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage {
  private readonly session = inject(SessionService);
  private readonly pendingBooking = inject(PendingBookingService);
  private readonly router = inject(Router);
  private readonly businessContext = inject(BusinessContextService);

  /**
   * `?volver=`: la pantalla del cliente que pidió entrar, como sus citas
   * desde el enlace del correo. Al entrar se vuelve a ella.
   */
  readonly volver = input<string>();

  readonly slug = this.businessContext.slug;
  readonly registerUrl = this.businessContext.url('registro');

  readonly mode = signal<LoginMode>('code');
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);
  /** A dónde salió el código: con él la pantalla pasa a pedirlo. */
  readonly codeSentTo = signal<string | null>(null);

  readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    addIcons({ calendarOutline, eyeOffOutline, eyeOutline });
  }

  /** Sólo existe con la contraseña a la vista. */
  private readonly passwordInput = viewChild<IonInput>('passwordInput');

  /**
   * El "siguiente" del teclado anuncia otro campo: hay que llevar el foco ahí,
   * porque el input nativo vive en el shadow DOM y el salto no ocurre solo.
   * Sin contraseña a la vista, Enter envía el correo.
   */
  focusPassword(event: Event): void {
    const next = this.passwordInput();

    if (this.mode() !== 'password' || !next) {
      return;
    }

    event.preventDefault();
    void next.setFocus();
  }

  togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  /** Cambia entre el código y la contraseña sin perder el correo escrito. */
  switchMode(mode: LoginMode): void {
    this.mode.set(mode);
    this.errorMessage.set(null);
    const password = this.form.controls.password;
    password.setValidators(mode === 'password' ? [Validators.required] : []);
    password.updateValueAndValidity();
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.mode() === 'code') {
      this.sendCode();
    } else {
      this.loginWithPassword();
    }
  }

  /**
   * Quien venía con una cita a medias vuelve a la reserva, y quien iba a
   * otra pantalla, a ella; si no, al inicio.
   */
  onVerified(): void {
    void this.router.navigateByUrl(
      this.pendingBooking.nextUrlAfterAuth(this.volver()),
      { replaceUrl: true },
    );
  }

  /** De vuelta al formulario desde el código, por si el correo estaba mal. */
  backToLogin(): void {
    this.codeSentTo.set(null);
  }

  private sendCode(): void {
    const { email } = this.form.getRawValue();
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    // Responde igual exista el cliente o no: se pasa siempre a pedir el código.
    this.session.requestCode(email, this.slug()).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.codeSentTo.set(email);
      },
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private loginWithPassword(): void {
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.session.login(this.slug(), this.form.getRawValue()).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.onVerified();
      },
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }
}
