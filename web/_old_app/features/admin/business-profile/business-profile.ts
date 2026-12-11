import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';

import { apiErrorMessage } from '../../../core/http/api-error-message';
import {
  GetBusinessProfileUseCase,
  UpdateBusinessProfileUseCase,
} from '../../../domain/business/use-cases';
import { fileToCompressedDataUrl } from '../../shared/image-upload';
import { SkeletonFormComponent } from '../../shared/skeleton';

/** La foto del local se ve a media pantalla: necesita más lado que un avatar. */
const LOCAL_PHOTO_MAX_DIMENSION = 1200;

interface BusinessProfileForm {
  name: FormControl<string>;
  address: FormControl<string>;
  phone: FormControl<string>;
  googleReviewUrl: FormControl<string>;
  headline: FormControl<string>;
  description: FormControl<string>;
}

@Component({
  selector: 'app-business-profile',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SkeletonFormComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './business-profile.html',
})
export class BusinessProfile implements OnInit {
  private readonly getBusinessProfileUseCase = inject(GetBusinessProfileUseCase);
  private readonly updateBusinessProfileUseCase = inject(UpdateBusinessProfileUseCase);
  private readonly messageService = inject(MessageService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploadingPhoto = signal(false);

  /** Foto del local; se guarda al vuelo al elegirla, como la del barbero. */
  protected readonly photo = signal<string | null>(null);

  protected readonly form = new FormGroup<BusinessProfileForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    address: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(4)],
    }),
    phone: new FormControl('', { nonNullable: true }),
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
  });

  ngOnInit(): void {
    this.getBusinessProfileUseCase.execute().subscribe({
      next: (profile) => {
        this.form.setValue({
          name: profile.name,
          address: profile.address,
          phone: profile.phone ?? '',
          googleReviewUrl: profile.googleReviewUrl ?? '',
          headline: profile.headline ?? '',
          description: profile.description ?? '',
        });
        this.photo.set(profile.photo);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar el perfil',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const { name, address, phone, googleReviewUrl, headline, description } =
      this.form.getRawValue();

    this.updateBusinessProfileUseCase
      .execute({
        name,
        address,
        phone: phone || null,
        googleReviewUrl: googleReviewUrl || null,
        headline: headline || null,
        description: description || null,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.messageService.add({ severity: 'success', summary: 'Guardado' });
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'No se pudo guardar',
            detail: apiErrorMessage(error),
          });
        },
      });
  }

  async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file || this.uploadingPhoto()) {
      return;
    }

    this.uploadingPhoto.set(true);

    let dataUrl: string;
    try {
      dataUrl = await fileToCompressedDataUrl(file, LOCAL_PHOTO_MAX_DIMENSION);
    } catch {
      this.uploadingPhoto.set(false);
      this.messageService.add({
        severity: 'error',
        summary: 'No se pudo leer la imagen',
        detail: 'Intenta con otra foto.',
      });
      return;
    }

    this.updateBusinessProfileUseCase.execute({ photo: dataUrl }).subscribe({
      next: () => {
        this.uploadingPhoto.set(false);
        this.photo.set(dataUrl);
        this.messageService.add({ severity: 'success', summary: 'Foto actualizada' });
      },
      error: (error: unknown) => {
        this.uploadingPhoto.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo subir la foto',
          detail: apiErrorMessage(error),
        });
      },
    });
  }
}
