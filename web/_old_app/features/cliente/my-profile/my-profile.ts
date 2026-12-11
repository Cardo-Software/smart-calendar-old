import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputMaskModule } from 'primeng/inputmask';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { apiErrorMessage } from '../../../core/http/api-error-message';
import { DIAL_CODES, splitPhone } from '../../../core/phone/dial-codes';
import {
  GetMyProfileUseCase,
  UpdateMyProfileUseCase,
} from '../../../domain/my-profile/use-cases';
import { SkeletonFormComponent } from '../../shared/skeleton';

const PHONE_PATTERN = /^[0-9]{10}$/;

interface MyProfileForm {
  name: FormControl<string>;
  dialCode: FormControl<string>;
  phone: FormControl<string>;
  email: FormControl<string>;
}

@Component({
  selector: 'app-my-profile',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputMaskModule,
    InputTextModule,
    SelectModule,
    SkeletonFormComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-profile.html',
})
export class MyProfile implements OnInit {
  private readonly getMyProfileUseCase = inject(GetMyProfileUseCase);
  private readonly updateMyProfileUseCase = inject(UpdateMyProfileUseCase);
  private readonly messageService = inject(MessageService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly dialCodes = DIAL_CODES;

  protected readonly form = new FormGroup<MyProfileForm>({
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
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.email],
    }),
  });

  ngOnInit(): void {
    this.getMyProfileUseCase.execute().subscribe({
      next: (profile) => {
        const { dialCode, phone } = splitPhone(profile.phone);
        this.form.setValue({
          name: profile.name,
          dialCode,
          phone,
          email: profile.email ?? '',
        });
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar tu perfil',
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

    const { name, dialCode, phone, email } = this.form.getRawValue();

    this.updateMyProfileUseCase
      .execute({ name, phone: `${dialCode}${phone}`, email: email || undefined })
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
}
