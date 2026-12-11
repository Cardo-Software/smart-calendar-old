import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonAlert,
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  type AlertButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { logOutOutline, personOutline } from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import type { ChangePasswordRequest } from '../../api/auth.types';
import { ProfileApi } from '../../api/profile.api';
import type { MyProfile } from '../../api/profile.types';
import { BusinessContextService } from '../../core/services/business-context.service';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { SessionService } from '../../core/services/session.service';
import { ColorSchemePickerComponent } from '../../shared/components/color-scheme-picker.component';
import { DeleteAccountAlertComponent } from '../../shared/components/delete-account-alert.component';
import { PasswordSectionComponent } from '../../shared/components/password-section.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import {
  DEFAULT_DIAL_CODE,
  DIAL_CODES,
  splitPhone,
} from '../../shared/utils/dial-codes';

const PHONE_PATTERN = /^[0-9]{10}$/;

@Component({
  selector: 'app-profile',
  imports: [
    ReactiveFormsModule,
    IonAlert,
    IonButton,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToast,
    IonToolbar,
    ColorSchemePickerComponent,
    DeleteAccountAlertComponent,
    PasswordSectionComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
})
export class ProfilePage {
  private readonly profileApi = inject(ProfileApi);
  private readonly session = inject(SessionService);
  private readonly clientPreview = inject(ClientPreviewService);
  private readonly router = inject(Router);
  private readonly businessContext = inject(BusinessContextService);

  readonly dialCodes = DIAL_CODES;
  /** En la vista de cliente del panel, el cliente de ejemplo y no el dueño. */
  readonly user = this.clientPreview.user;
  readonly profile = signal<MyProfile | null>(null);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);

  /** En la vista de cliente no hay cuenta de verdad que confirmar ni borrar. */
  readonly isPreview = this.clientPreview.isActive;
  readonly isLogoutAlertOpen = signal(false);
  readonly isDeleteAlertOpen = signal(false);
  readonly isResending = signal(false);
  readonly isResent = signal(false);
  readonly isVerifying = signal(false);
  readonly verifyError = signal<string | null>(null);

  /** Los 6 dígitos que llegaron al correo nuevo. */
  readonly code = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/^\d{6}$/)],
  });

  /** Correo guardado y todavía sin confirmar: no le llegan avisos. */
  readonly isEmailUnverified = computed(() => {
    const profile = this.profile();
    return !!profile?.email && !profile.emailVerified && !this.isPreview();
  });

  readonly logoutButtons: AlertButton[] = [
    { text: 'Cancelar', role: 'cancel' },
    {
      text: 'Cerrar sesión',
      role: 'destructive',
      handler: () => this.signOut(),
    },
  ];

  /** La llamada que hace la alerta de baja con la contraseña, si la hay. */
  readonly requestDeletion = (password?: string) =>
    this.profileApi.requestDeletion({ password });

  /** Poner o cambiar la contraseña va por el mismo PATCH del perfil. */
  readonly changePassword = (body: ChangePasswordRequest) =>
    this.profileApi.update(body);

  /** Sin perfil cargado todavía se supone que sí, como era antes del código. */
  readonly hasPassword = computed(() => this.profile()?.hasPassword ?? true);

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    dialCode: new FormControl(DEFAULT_DIAL_CODE, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PHONE_PATTERN)],
    }),
    /** Con él entra: se puede cambiar, pero no dejar vacío. */
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });

  constructor() {
    addIcons({ logOutOutline, personOutline });
    this.load();
  }

  save(): void {
    if (this.form.invalid || this.isSaving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const { name, dialCode, phone, email } = this.form.getRawValue();

    this.profileApi
      .update({
        name,
        phone: `${dialCode}${phone}`,
        email: email.trim(),
      })
      .subscribe({
        next: (profile) => {
          this.isSaving.set(false);
          this.profile.set(profile);
          this.isResent.set(false);
          this.code.reset();
          this.toastMessage.set(
            profile.emailVerified || !profile.email
              ? 'Perfil actualizado.'
              : 'Perfil actualizado. Te mandamos un código para confirmar tu correo.',
          );
        },
        error: (error: unknown) => {
          this.isSaving.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /** Se pide confirmación: el botón está al final y es fácil tocarlo. */
  logout(): void {
    this.isLogoutAlertOpen.set(true);
  }

  resendVerification(): void {
    if (this.isResending()) {
      return;
    }

    this.isResending.set(true);
    this.profileApi.resendVerification().subscribe({
      next: () => {
        this.isResending.set(false);
        this.isResent.set(true);
      },
      error: (error: unknown) => {
        this.isResending.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /**
   * Sólo dígitos: al pegar llega a veces "123 456" o con texto alrededor. Sin
   * `maxlength` en el campo, que cortaría lo pegado antes de limpiarlo.
   */
  onCodeInput(event: Event): void {
    const raw = String(
      (event as CustomEvent<{ value?: string | null }>).detail?.value ?? '',
    );
    const digits = raw.replace(/\D/g, '').slice(0, 6);

    if (digits !== raw) {
      this.code.setValue(digits);
    }
    this.verifyError.set(null);
  }

  /** El código del correo nuevo: lo confirma y ya le llegan los avisos. */
  verifyEmail(): void {
    if (this.code.invalid || this.isVerifying()) {
      this.code.markAsTouched();
      return;
    }

    this.isVerifying.set(true);
    this.verifyError.set(null);

    this.profileApi.verifyEmail(this.code.value).subscribe({
      next: (profile) => {
        this.isVerifying.set(false);
        this.profile.set(profile);
        this.code.reset();
        this.toastMessage.set('Correo confirmado.');
      },
      error: (error: unknown) => {
        this.isVerifying.set(false);
        this.code.reset();
        this.verifyError.set(apiErrorMessage(error));
      },
    });
  }

  /** Tras poner la primera contraseña, el perfil ofrece cambiarla. */
  onPasswordSaved(): void {
    const profile = this.profile();
    if (profile) {
      this.profile.set({ ...profile, hasPassword: true });
    }
    this.session.markHasPassword();
  }

  /** Sin correo confirmado la cuenta se borró en el momento: se sale. */
  onDeleted(): void {
    this.session.logout();
    void this.router.navigateByUrl(this.businessContext.url(), {
      replaceUrl: true,
    });
  }

  /**
   * Cerrar sesión devuelve al escaparate, no al formulario de entrada: quien
   * acaba de salir no ha pedido volver a entrar. Desde ahí puede irse, mirar
   * la barbería o entrar otra vez, y con `replaceUrl` el botón de atrás no le
   * mete de nuevo en la sesión que acaba de cerrar.
   *
   * En la vista de cliente sale el cliente de ejemplo, no el dueño: su sesión
   * del panel sigue abierta debajo y "Salir" de la barra lo devuelve a ella.
   */
  signOut(): void {
    if (this.clientPreview.isActive()) {
      this.clientPreview.signOut();
    } else {
      this.session.logout();
    }

    void this.router.navigateByUrl(this.businessContext.url(), {
      replaceUrl: true,
    });
  }

  private load(): void {
    this.isLoading.set(true);

    this.profileApi.get().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.fill(profile);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /** El backend guarda el teléfono entero; el formulario lo edita en dos. */
  private fill(profile: MyProfile): void {
    const { dialCode, phone } = splitPhone(profile.phone);

    this.form.setValue({
      name: profile.name,
      dialCode,
      phone,
      email: profile.email ?? '',
    });
  }
}
