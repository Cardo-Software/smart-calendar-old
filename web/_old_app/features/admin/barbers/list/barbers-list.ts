import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';

import { apiErrorMessage } from '../../../../core/http/api-error-message';
import type { BarberView } from '../../../../api/barbers.api';
import {
  CreateBarberUseCase,
  ListBarbersUseCase,
} from '../../../../domain/barbers/use-cases';
import { initials } from '../../../shared/initials';
import { SkeletonRowsComponent } from '../../../shared/skeleton';

interface CreateBarberForm {
  name: FormControl<string>;
  specialty: FormControl<string>;
}

@Component({
  selector: 'app-barbers-list',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    SkeletonRowsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barbers-list.html',
})
export class BarbersList {
  private readonly listBarbersUseCase = inject(ListBarbersUseCase);
  private readonly createBarberUseCase = inject(CreateBarberUseCase);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);

  protected readonly initials = initials;
  protected readonly barbers = signal<BarberView[]>([]);
  protected readonly loading = signal(true);
  protected readonly dialogVisible = signal(false);
  protected readonly submitting = signal(false);

  protected readonly form = new FormGroup<CreateBarberForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    specialty: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.listBarbersUseCase.execute().subscribe({
      next: (barbers) => {
        this.barbers.set(barbers);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar la lista',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  openCreateDialog(): void {
    this.form.reset({ name: '', specialty: '' });
    this.dialogVisible.set(true);
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const { name, specialty } = this.form.getRawValue();

    this.createBarberUseCase.execute({ name, specialty: specialty || null }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.dialogVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Barbero creado',
          detail: name,
        });
        this.load();
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo crear el barbero',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  openDetail(barber: BarberView): void {
    void this.router.navigate(['/admin/barberos', barber.id]);
  }
}
