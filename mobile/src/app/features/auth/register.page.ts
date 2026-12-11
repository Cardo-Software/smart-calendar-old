import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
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
  IonSelect,
  IonSelectOption,
  IonSpinner,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { calendarOutline } from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { PendingBookingService } from '../../core/booking/pending-booking.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import { SessionService } from '../../core/services/session.service';
import { DEFAULT_DIAL_CODE, DIAL_CODES } from '../../shared/utils/dial-codes';
import { OtpStepComponent } from './components/otp-step.component';

const PHONE_PATTERN = /^[0-9]{10}$/;

/**
 * El registro del cliente: nombre, teléfono y correo, sin contraseña. Al
 * enviarlo llega un código al correo, y con él entra. La contraseña, si la
 * quiere, se pone luego desde su perfil.
 */
@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonButton,
    IonContent,
    IonIcon,
    IonInput,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    OtpStepComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
})
export class RegisterPage {
  private readonly session = inject(SessionService);
  private readonly pendingBooking = inject(PendingBookingService);
  private readonly router = inject(Router);
  private readonly businessContext = inject(BusinessContextService);

  readonly loginUrl = this.businessContext.url('login');
  readonly slug = this.businessContext.slug;

  readonly dialCodes = DIAL_CODES;
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** A dónde salió el código: con él la pantalla pasa a pedirlo. */
  readonly codeSentTo = signal<string | null>(null);

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    dialCode: new FormControl(DEFAULT_DIAL_CODE, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    /** Para que el negocio pueda llamarle. */
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PHONE_PATTERN)],
    }),
    /** Con él entra: ahí le llegan el código y los avisos de sus citas. */
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });

  constructor() {
    addIcons({ calendarOutline });
  }

  /**
   * El "siguiente" del teclado anuncia otro campo: hay que llevar el foco ahí,
   * porque el input nativo vive en el shadow DOM y el salto no ocurre solo.
   */
  focusNext(next: IonInput, event: Event): void {
    event.preventDefault();
    void next.setFocus();
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const { name, dialCode, phone, email } = this.form.getRawValue();

    this.session
      .registerClient(this.slug(), {
        name: name.trim(),
        phone: `${dialCode}${phone}`,
        email: email.trim(),
      })
      .subscribe({
        next: (result) => {
          this.isSubmitting.set(false);
          this.codeSentTo.set(result.email);
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /** Quien venía con una cita a medias vuelve a la reserva, no al inicio. */
  onVerified(): void {
    void this.router.navigateByUrl(this.pendingBooking.nextUrlAfterAuth(), {
      replaceUrl: true,
    });
  }

  /** De vuelta al formulario desde el código, por si el correo estaba mal. */
  backToForm(): void {
    this.codeSentTo.set(null);
  }
}
