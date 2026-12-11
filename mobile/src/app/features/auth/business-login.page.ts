import {
  ChangeDetectionStrategy,
  Component,
  inject,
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
import { eyeOffOutline, eyeOutline, storefrontOutline } from 'ionicons/icons';

import { apiErrorMessage, isApiError } from '../../api/api-error.types';
import { SessionService } from '../../core/services/session.service';
import { OtpStepComponent } from './components/otp-step.component';

/** Lo normal es entrar con el código; la contraseña es para quien se puso una. */
type LoginMode = 'code' | 'password';

/**
 * La entrada del mostrador, separada de la del cliente porque el backend las
 * separa: una cuenta del negocio no vive dentro de un local en la URL —su
 * correo es único en toda la plataforma— y va por `/auth/...`, no por la
 * ruta pública del negocio.
 *
 * Se entra con el correo y un código que llega a él. Quien se puso una
 * contraseña desde Mi negocio puede usarla en su lugar.
 */
@Component({
  selector: 'app-business-login',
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
  templateUrl: './business-login.page.html',
  styleUrls: ['./business-login.page.scss'],
})
export class BusinessLoginPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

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
    addIcons({ eyeOffOutline, eyeOutline, storefrontOutline });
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

  onVerified(): void {
    void this.router.navigateByUrl(this.session.homeUrl(), {
      replaceUrl: true,
    });
  }

  /** De vuelta al formulario desde el código, por si el correo estaba mal. */
  backToLogin(): void {
    this.codeSentTo.set(null);
  }

  private sendCode(): void {
    const { email } = this.form.getRawValue();
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    // Responde igual exista la cuenta o no: se pasa siempre a pedir el código.
    this.session.requestCode(email).subscribe({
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

    this.session.loginAccount(this.form.getRawValue()).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.onVerified();
      },
      error: (error: unknown) => {
        this.isSubmitting.set(false);

        // Contraseña bien, correo sin confirmar: el código lo confirma.
        if (isApiError(error) && error.code === 'EMAIL_NOT_VERIFIED') {
          this.sendCode();
          return;
        }

        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }
}
