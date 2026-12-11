import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { PendingBookingStorageService } from '../../../core/booking/pending-booking-storage.service';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { LoginUseCase } from '../../../domain/auth/use-cases';

interface LoginForm {
  username: FormControl<string>;
  password: FormControl<string>;
}

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MessageModule,
    PasswordModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
})
export class Login {
  private readonly loginUseCase = inject(LoginUseCase);
  private readonly router = inject(Router);
  private readonly pendingBookingStorage = inject(PendingBookingStorageService);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = new FormGroup<LoginForm>({
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
  });

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.loginUseCase.execute(this.form.getRawValue()).subscribe({
      next: (user) => {
        // Quien venía con una reserva a medias entra por "Mis citas": ahí se
        // retoma el borrador. El resto aterriza en la pantalla de inicio.
        void this.router.navigateByUrl(
          user.role === 'ADMIN'
            ? '/admin'
            : this.pendingBookingStorage.has()
              ? '/cliente/citas'
              : '/cliente',
        );
      },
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
