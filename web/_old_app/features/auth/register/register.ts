import { toSignal } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputMaskModule } from 'primeng/inputmask';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { SelectModule } from 'primeng/select';

import { PendingBookingStorageService } from '../../../core/booking/pending-booking-storage.service';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { DIAL_CODES } from '../../../core/phone/dial-codes';
import { RegisterClientUseCase } from '../../../domain/auth/use-cases';

const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$/i;
const PHONE_PATTERN = /^[0-9]{10}$/;
const PASSWORD_MIN_LENGTH = 8;

function passwordComplexityValidator(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value ?? '';
  const errors: ValidationErrors = {};

  if (!/[a-z]/.test(value)) {
    errors['lowercase'] = true;
  }
  if (!/[A-Z]/.test(value)) {
    errors['uppercase'] = true;
  }
  if (!/[0-9]/.test(value)) {
    errors['number'] = true;
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    errors['specialChar'] = true;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}

interface RegisterForm {
  username: FormControl<string>;
  name: FormControl<string>;
  dialCode: FormControl<string>;
  phone: FormControl<string>;
  email: FormControl<string>;
  password: FormControl<string>;
}

@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputMaskModule,
    InputTextModule,
    MessageModule,
    PasswordModule,
    SelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.html',
})
export class Register {
  private readonly registerUseCase = inject(RegisterClientUseCase);
  private readonly router = inject(Router);
  private readonly pendingBookingStorage = inject(PendingBookingStorageService);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly dialCodes = DIAL_CODES;

  protected readonly form = new FormGroup<RegisterForm>({
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(USERNAME_PATTERN)],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    dialCode: new FormControl(DIAL_CODES[0].value, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PHONE_PATTERN)],
    }),
    // Opcional: sin él, el cliente simplemente no recibe las notificaciones
    // de cita por correo (confirmada, reagendada, cancelada).
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        passwordComplexityValidator,
      ],
    }),
  });

  private readonly passwordValue = toSignal(this.form.controls.password.valueChanges, {
    initialValue: '',
  });

  protected readonly passwordChecks = computed(() => {
    const value = this.passwordValue() ?? '';
    return {
      length: value.length >= PASSWORD_MIN_LENGTH,
      lowercase: /[a-z]/.test(value),
      uppercase: /[A-Z]/.test(value),
      number: /[0-9]/.test(value),
      specialChar: /[^A-Za-z0-9]/.test(value),
    };
  });

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    const { username, name, dialCode, phone, email, password } = this.form.getRawValue();

    this.registerUseCase
      .execute({
        username,
        name,
        phone: `${dialCode}${phone}`,
        email: email || undefined,
        password,
      })
      .subscribe({
        next: () =>
          void this.router.navigateByUrl(
            this.pendingBookingStorage.has() ? '/cliente/citas' : '/cliente',
          ),
        error: (error: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(this.toMessage(error));
        },
      });
  }

  private toMessage(error: unknown): string {
    if (isApiError(error)) {
      return (error as ApiError).message;
    }

    return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }
}
