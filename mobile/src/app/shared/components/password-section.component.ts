import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  IonButton,
  IonIcon,
  IonInput,
  IonNote,
  IonSpinner,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  checkmarkCircle,
  chevronForwardOutline,
  ellipseOutline,
  keyOutline,
} from 'ionicons/icons';
import type { Observable } from 'rxjs';

import { apiErrorMessage } from '../../api/api-error.types';
import type { ChangePasswordRequest } from '../../api/auth.types';
import {
  PASSWORD_MIN_LENGTH,
  describePasswordRules,
  passwordComplexityValidator,
} from '../utils/password-rules';

/**
 * La contraseña opcional, desde dentro: se entra con el código del correo y,
 * si se quiere, se pone una para entrar también con ella. Quien ya tiene una
 * la cambia escribiendo la actual.
 *
 * Lo usan el perfil del cliente y Mi negocio; cada uno pasa su llamada al API.
 */
@Component({
  selector: 'app-password-section',
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonIcon,
    IonInput,
    IonNote,
    IonSpinner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './password-section.component.html',
  styleUrls: ['./password-section.component.scss'],
})
export class PasswordSectionComponent {
  readonly hasPassword = input(false);
  /** La llamada al API con la contraseña actual (si la hay) y la nueva. */
  readonly request =
    input.required<(body: ChangePasswordRequest) => Observable<unknown>>();

  /** Se guardó: quien la usa marca que ya hay contraseña. */
  readonly saved = output<void>();

  readonly isOpen = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly isDone = signal(false);

  readonly form = new FormGroup({
    currentPassword: new FormControl('', { nonNullable: true }),
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        passwordComplexityValidator,
      ],
    }),
  });

  private readonly newValue = toSignal(
    this.form.controls.newPassword.valueChanges,
    { initialValue: '' },
  );

  readonly rules = computed(() => describePasswordRules(this.newValue() ?? ''));

  readonly status = computed(() =>
    this.hasPassword()
      ? 'Entras con un código o con tu contraseña.'
      : 'Entras con un código que te llega al correo.',
  );

  constructor() {
    addIcons({ checkmarkCircle, chevronForwardOutline, ellipseOutline, keyOutline });
  }

  toggle(): void {
    const opening = !this.isOpen();
    this.isOpen.set(opening);
    this.errorMessage.set(null);
    this.isDone.set(false);
    this.form.reset();

    // La actual sólo se pide si existe.
    const current = this.form.controls.currentPassword;
    current.setValidators(this.hasPassword() ? [Validators.required] : []);
    current.updateValueAndValidity();
  }

  submit(): void {
    if (this.form.invalid || this.isSaving()) {
      this.form.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword } = this.form.getRawValue();
    this.isSaving.set(true);
    this.errorMessage.set(null);

    this.request()({
      ...(this.hasPassword() ? { currentPassword } : {}),
      newPassword,
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.isOpen.set(false);
        this.isDone.set(true);
        this.form.reset();
        this.saved.emit();
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }
}
