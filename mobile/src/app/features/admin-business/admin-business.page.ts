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
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonNote,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToast,
  IonToggle,
  IonToolbar,
  type AlertButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cameraOutline,
  chevronForwardOutline,
  eyeOutline,
  imageOutline,
  logOutOutline,
  pricetagsOutline,
  storefrontOutline,
  timeOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { AuthApi } from '../../api/auth.api';
import type { ChangePasswordRequest } from '../../api/auth.types';
import { BusinessApi } from '../../api/business.api';
import type { BusinessProfile } from '../../api/business.types';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { SessionService } from '../../core/services/session.service';
import { ColorSchemePickerComponent } from '../../shared/components/color-scheme-picker.component';
import { DeleteAccountAlertComponent } from '../../shared/components/delete-account-alert.component';
import { PasswordSectionComponent } from '../../shared/components/password-section.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { businessVertical } from '../../shared/utils/business-verticals';
import { fileToCompressedDataUrl } from '../../shared/utils/image-file';

/** La foto del local se ve a media pantalla: necesita más lado que un avatar. */
const LOCAL_PHOTO_MAX_DIMENSION = 1200;

/**
 * La ficha del negocio: lo que el cliente ve al abrir la app, y cómo se
 * comportan sus recordatorios. Aquí abajo está también la salida, porque una
 * cuenta del negocio no tiene pantalla de perfil propia —no tiene ficha de
 * cliente— y ésta es la sección que habla de ella.
 *
 * Sólo el dueño puede guardar: el backend responde 403 al personal, así que
 * aquí el formulario se enseña en frío y sin botón en vez de dejar escribir
 * para que rebote al final.
 */
@Component({
  selector: 'app-admin-business',
  imports: [
    ReactiveFormsModule,
    IonAlert,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonNote,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToast,
    IonToggle,
    IonToolbar,
    ColorSchemePickerComponent,
    DeleteAccountAlertComponent,
    PasswordSectionComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-business.page.html',
  styleUrls: ['./admin-business.page.scss'],
})
export class AdminBusinessPage {
  private readonly businessApi = inject(BusinessApi);
  private readonly authApi = inject(AuthApi);
  private readonly session = inject(SessionService);
  private readonly clientPreview = inject(ClientPreviewService);
  private readonly router = inject(Router);

  readonly user = this.session.user;
  readonly isOwner = this.session.isOwner;
  /**
   * Las sesiones guardadas antes del código no traen el dato, y entonces
   * todas las cuentas tenían contraseña.
   */
  readonly hasPassword = computed(
    () => this.session.user()?.hasPassword ?? true,
  );
  /** Un restaurante tiene un horario propio; los demás lo ponen a cada profesional. */
  readonly isRestaurant = computed(
    () =>
      businessVertical(this.session.business()?.type).resourceKind === 'TABLE',
  );

  readonly photo = signal<string | null>(null);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly isUploadingPhoto = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);
  readonly isLogoutAlertOpen = signal(false);
  readonly isDeleteAlertOpen = signal(false);

  readonly logoutButtons: AlertButton[] = [
    { text: 'Cancelar', role: 'cancel' },
    {
      text: 'Cerrar sesión',
      role: 'destructive',
      handler: () => this.signOut(),
    },
  ];

  /** La llamada que hace la alerta de baja con la contraseña del dueño. */
  readonly requestDeletion = (password?: string) =>
    this.businessApi.requestDeletion({ password });

  /** La llamada que hace la sección de contraseña. */
  readonly changePassword = (body: ChangePasswordRequest) =>
    this.authApi.changeAccountPassword(body);

  onPasswordSaved(): void {
    this.session.markHasPassword();
  }

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    address: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(4)],
    }),
    phone: new FormControl('', { nonNullable: true }),
    contactEmail: new FormControl('', {
      nonNullable: true,
      validators: [Validators.email],
    }),
    googleReviewUrl: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(/^https:\/\/.+/)],
    }),
    headline: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(120)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    remindersEnabled: new FormControl(true, { nonNullable: true }),
    /** Horas de antelación del aviso; el backend lo acota entre 1 y 168. */
    reminderHoursBefore: new FormControl(24, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(168)],
    }),
  });

  constructor() {
    addIcons({
      cameraOutline,
      chevronForwardOutline,
      eyeOutline,
      imageOutline,
      logOutOutline,
      pricetagsOutline,
      storefrontOutline,
      timeOutline,
    });

    this.load();
  }

  /** Al horario del restaurante, el que comparten todas las mesas. */
  goToOpeningHours(): void {
    void this.router.navigate(['/admin/negocio/horario']);
  }

  /** Al catálogo, que es configuración del negocio como esta ficha. */
  goToServices(): void {
    void this.router.navigate(['/admin/negocio/servicios']);
  }

  save(): void {
    if (!this.isOwner() || this.form.invalid || this.isSaving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const {
      name,
      address,
      phone,
      contactEmail,
      googleReviewUrl,
      headline,
      description,
      remindersEnabled,
      reminderHoursBefore,
    } = this.form.getRawValue();

    this.businessApi
      .update({
        name,
        // Vacío significa "quítalo", y eso el backend lo entiende como null.
        address: address || null,
        phone: phone || null,
        contactEmail: contactEmail || null,
        googleReviewUrl: googleReviewUrl || null,
        headline: headline || null,
        description: description || null,
        remindersEnabled,
        reminderHoursBefore,
      })
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.toastMessage.set('Ficha guardada.');
        },
        error: (error: unknown) => {
          this.isSaving.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /** La foto se guarda sola al elegirla: no espera al botón del formulario. */
  async changePhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file || this.isUploadingPhoto() || !this.isOwner()) {
      return;
    }

    this.isUploadingPhoto.set(true);
    this.errorMessage.set(null);

    let dataUrl: string;

    try {
      dataUrl = await fileToCompressedDataUrl(file, LOCAL_PHOTO_MAX_DIMENSION);
    } catch {
      this.isUploadingPhoto.set(false);
      this.errorMessage.set('No se pudo leer la imagen. Prueba con otra foto.');
      return;
    }

    this.businessApi.update({ photo: dataUrl }).subscribe({
      next: () => {
        this.isUploadingPhoto.set(false);
        this.photo.set(dataUrl);
        this.toastMessage.set('Foto actualizada.');
      },
      error: (error: unknown) => {
        this.isUploadingPhoto.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /**
   * La página del negocio tal y como la ve un cliente, sin salir del panel:
   * aquí se edita lo que enseña, así que es donde más falta hace mirarla.
   */
  openClientPreview(): void {
    this.clientPreview.open();
  }

  /** Se pide confirmación: el botón está al final y es fácil tocarlo. */
  logout(): void {
    this.isLogoutAlertOpen.set(true);
  }

  /**
   * Cerrar sesión devuelve al escaparate, no al formulario de entrada: quien
   * acaba de salir no ha pedido volver a entrar. Desde ahí puede irse, mirar
   * la barbería o entrar otra vez, y con `replaceUrl` el botón de atrás no le
   * mete de nuevo en la sesión que acaba de cerrar.
   */
  signOut(): void {
    this.session.logout();
    void this.router.navigateByUrl('/', { replaceUrl: true });
  }

  private load(): void {
    this.isLoading.set(true);

    this.businessApi.get().subscribe({
      next: (profile) => {
        this.fill(profile);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private fill(profile: BusinessProfile): void {
    this.form.setValue({
      name: profile.name,
      address: profile.address ?? '',
      phone: profile.phone ?? '',
      contactEmail: profile.contactEmail ?? '',
      googleReviewUrl: profile.googleReviewUrl ?? '',
      headline: profile.headline ?? '',
      description: profile.description ?? '',
      remindersEnabled: profile.remindersEnabled,
      reminderHoursBefore: profile.reminderHoursBefore,
    });
    this.photo.set(profile.photo);

    // El personal mira pero no toca: guardar le respondería 403.
    if (!this.isOwner()) {
      this.form.disable({ emitEvent: false });
    }
  }
}
