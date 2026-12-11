import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmationService } from 'primeng/api';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import type { BarberDetailView, ScheduleEntry } from '../../../../api/barbers.api';
import type { ServiceView } from '../../../../api/services.api';
import { apiErrorMessage } from '../../../../core/http/api-error-message';
import { fileToCompressedDataUrl } from '../../../shared/image-upload';
import { initials } from '../../../shared/initials';
import {
  GetBarberPortfolioUseCase,
  GetBarberUseCase,
  ReplaceBarberPortfolioUseCase,
  ReplaceScheduleUseCase,
  UpdateBarberUseCase,
} from '../../../../domain/barbers/use-cases';
import {
  ArchiveServiceUseCase,
  CreateServiceUseCase,
  ListServicesUseCase,
  UpdateServiceUseCase,
} from '../../../../domain/services/use-cases';
import { SkeletonFormComponent, SkeletonLinesComponent } from '../../../shared/skeleton';

interface BarberForm {
  name: FormControl<string>;
  specialty: FormControl<string>;
}

interface ServiceForm {
  name: FormControl<string>;
  durationMinutes: FormControl<number>;
}

const WEEKDAY_OPTIONS = [
  { label: 'Domingo', value: 0 },
  { label: 'Lunes', value: 1 },
  { label: 'Martes', value: 2 },
  { label: 'Miércoles', value: 3 },
  { label: 'Jueves', value: 4 },
  { label: 'Viernes', value: 5 },
  { label: 'Sábado', value: 6 },
];

/**
 * Una fila del editor de horario. Las horas viven como Date porque el selector
 * de PrimeNG trabaja con fechas; sólo cuenta la hora del día, y se traducen a
 * las cadenas "HH:mm" de ScheduleEntry al guardar.
 */
interface ScheduleRow {
  weekday: number;
  start: Date;
  end: Date;
}

/** "HH:mm" -> Date de hoy con esa hora puesta. */
function toClock(time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours || 0, minutes || 0, 0, 0);

  return date;
}

/** Date -> "HH:mm", que es lo que entiende la API. */
function toTimeString(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${hours}:${minutes}`;
}

/** Minutos desde medianoche; sólo se usa para ordenar las filas. */
function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function toScheduleRow(entry: ScheduleEntry): ScheduleRow {
  return {
    weekday: entry.weekday,
    start: toClock(entry.startTime),
    end: toClock(entry.endTime),
  };
}

/** Una fila del editor de portafolio; puede tener fotos aún sin subir. */
interface PortfolioRow {
  beforePhoto: string | null;
  afterPhoto: string | null;
}

@Component({
  selector: 'app-barber-detail',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    SkeletonFormComponent,
    SkeletonLinesComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barber-detail.html',
})
export class BarberDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly getBarberUseCase = inject(GetBarberUseCase);
  private readonly updateBarberUseCase = inject(UpdateBarberUseCase);
  private readonly replaceScheduleUseCase = inject(ReplaceScheduleUseCase);
  private readonly getBarberPortfolioUseCase = inject(GetBarberPortfolioUseCase);
  private readonly replaceBarberPortfolioUseCase = inject(ReplaceBarberPortfolioUseCase);
  private readonly listServicesUseCase = inject(ListServicesUseCase);
  private readonly createServiceUseCase = inject(CreateServiceUseCase);
  private readonly updateServiceUseCase = inject(UpdateServiceUseCase);
  private readonly archiveServiceUseCase = inject(ArchiveServiceUseCase);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);

  private barberId = '';

  protected readonly initials = initials;
  protected readonly headerName = signal('');
  protected readonly headerSpecialty = signal('');
  protected readonly headerPhoto = signal<string | null>(null);
  protected readonly uploadingPhoto = signal(false);
  protected readonly loading = signal(true);
  protected readonly savingProfile = signal(false);
  protected readonly savingSchedule = signal(false);
  protected readonly schedule = signal<ScheduleRow[]>([]);
  protected readonly weekdayOptions = WEEKDAY_OPTIONS;

  protected readonly portfolioSides = ['beforePhoto', 'afterPhoto'] as const;
  protected readonly portfolio = signal<PortfolioRow[]>([]);
  protected readonly portfolioLoading = signal(true);
  protected readonly savingPortfolio = signal(false);
  /** `"<index>-before"` o `"<index>-after"` mientras esa foto se procesa. */
  protected readonly uploadingPortfolioSlot = signal<string | null>(null);

  protected readonly services = signal<ServiceView[]>([]);
  protected readonly servicesLoading = signal(true);
  protected readonly serviceDialogVisible = signal(false);
  protected readonly savingService = signal(false);
  private editingServiceId: string | null = null;

  protected readonly serviceForm = new FormGroup<ServiceForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    durationMinutes: new FormControl(30, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(5), Validators.max(480)],
    }),
  });

  protected readonly form = new FormGroup<BarberForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    specialty: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.barberId = this.route.snapshot.paramMap.get('barberId') ?? '';
    this.load();
    this.loadServices();
    this.loadPortfolio();
  }

  private loadServices(): void {
    this.servicesLoading.set(true);
    this.listServicesUseCase.execute(this.barberId).subscribe({
      next: (services) => {
        this.services.set(services);
        this.servicesLoading.set(false);
      },
      error: (error: unknown) => {
        this.servicesLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar el catálogo',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  openCreateServiceDialog(): void {
    this.editingServiceId = null;
    this.serviceForm.reset({ name: '', durationMinutes: 30 });
    this.serviceDialogVisible.set(true);
  }

  openEditServiceDialog(service: ServiceView): void {
    this.editingServiceId = service.id;
    this.serviceForm.setValue({
      name: service.name,
      durationMinutes: service.durationMinutes,
    });
    this.serviceDialogVisible.set(true);
  }

  submitService(): void {
    if (this.serviceForm.invalid || this.savingService()) {
      this.serviceForm.markAllAsTouched();
      return;
    }

    this.savingService.set(true);
    const request = this.serviceForm.getRawValue();

    const result$ = this.editingServiceId
      ? this.updateServiceUseCase.execute(this.editingServiceId, request)
      : this.createServiceUseCase.execute(this.barberId, request);

    result$.subscribe({
      next: () => {
        this.savingService.set(false);
        this.serviceDialogVisible.set(false);
        this.messageService.add({ severity: 'success', summary: 'Guardado' });
        this.loadServices();
      },
      error: (error: unknown) => {
        this.savingService.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo guardar el servicio',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  confirmArchiveService(service: ServiceView): void {
    this.confirmationService.confirm({
      header: 'Eliminar servicio',
      message: `¿Eliminar "${service.name}" del catálogo? Las citas ya agendadas no se ven afectadas.`,
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger' },
      accept: () => this.archiveService(service.id),
    });
  }

  private archiveService(serviceId: string): void {
    this.archiveServiceUseCase.execute(serviceId).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Servicio eliminado' });
        this.loadServices();
      },
      error: (error: unknown) => {
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo eliminar',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.getBarberUseCase.execute(this.barberId).subscribe({
      next: (barber) => {
        this.applyBarber(barber);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar el barbero',
          detail: apiErrorMessage(error),
        });
        void this.router.navigateByUrl('/admin/barberos');
      },
    });
  }

  private applyBarber(barber: BarberDetailView): void {
    this.form.setValue({
      name: barber.name,
      specialty: barber.specialty ?? '',
    });
    this.headerName.set(barber.name);
    this.headerSpecialty.set(barber.specialty ?? '');
    this.headerPhoto.set(barber.photo);
    this.schedule.set(barber.schedule.map(toScheduleRow).sort(byWeekdayThenStart));
  }

  saveProfile(): void {
    if (this.form.invalid || this.savingProfile()) {
      this.form.markAllAsTouched();
      return;
    }

    this.savingProfile.set(true);
    const { name, specialty } = this.form.getRawValue();

    this.updateBarberUseCase
      .execute(this.barberId, { name, specialty: specialty || null })
      .subscribe({
        next: () => {
          this.savingProfile.set(false);
          this.headerName.set(name);
          this.headerSpecialty.set(specialty);
          this.messageService.add({ severity: 'success', summary: 'Guardado' });
        },
        error: (error: unknown) => {
          this.savingProfile.set(false);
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
      dataUrl = await fileToCompressedDataUrl(file);
    } catch {
      this.uploadingPhoto.set(false);
      this.messageService.add({
        severity: 'error',
        summary: 'No se pudo leer la imagen',
        detail: 'Intenta con otra foto.',
      });
      return;
    }

    this.updateBarberUseCase.execute(this.barberId, { photo: dataUrl }).subscribe({
      next: () => {
        this.uploadingPhoto.set(false);
        this.headerPhoto.set(dataUrl);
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

  addScheduleRow(): void {
    this.schedule.update((rows) => [
      ...rows,
      { weekday: 1, start: toClock('09:00'), end: toClock('14:00') },
    ]);
  }

  removeScheduleRow(index: number): void {
    this.schedule.update((rows) => rows.filter((_, i) => i !== index));
  }

  updateRow(index: number, patch: Partial<ScheduleRow>): void {
    this.schedule.update((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  saveSchedule(): void {
    this.savingSchedule.set(true);
    const entries: ScheduleEntry[] = this.schedule().map((row) => ({
      weekday: row.weekday,
      startTime: toTimeString(row.start),
      endTime: toTimeString(row.end),
    }));

    this.replaceScheduleUseCase.execute(this.barberId, { entries }).subscribe({
      next: (saved) => {
        this.savingSchedule.set(false);
        this.schedule.set(saved.map(toScheduleRow).sort(byWeekdayThenStart));
        this.messageService.add({ severity: 'success', summary: 'Horario guardado' });
      },
      error: (error: unknown) => {
        this.savingSchedule.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo guardar el horario',
          detail: apiErrorMessage(error),
        });
      },
    });
  }
  private loadPortfolio(): void {
    this.portfolioLoading.set(true);
    this.getBarberPortfolioUseCase.execute(this.barberId).subscribe({
      next: (items) => {
        this.portfolio.set(items.map((item) => ({ ...item })));
        this.portfolioLoading.set(false);
      },
      error: (error: unknown) => {
        this.portfolioLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar el portafolio',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  addPortfolioRow(): void {
    this.portfolio.update((rows) => [...rows, { beforePhoto: null, afterPhoto: null }]);
  }

  removePortfolioRow(index: number): void {
    this.portfolio.update((rows) => rows.filter((_, i) => i !== index));
  }

  async onPortfolioPhotoSelected(
    event: Event,
    index: number,
    side: 'beforePhoto' | 'afterPhoto',
  ): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    const slot = `${index}-${side}`;
    if (!file || this.uploadingPortfolioSlot()) {
      return;
    }

    this.uploadingPortfolioSlot.set(slot);

    let dataUrl: string;
    try {
      dataUrl = await fileToCompressedDataUrl(file);
    } catch {
      this.uploadingPortfolioSlot.set(null);
      this.messageService.add({
        severity: 'error',
        summary: 'No se pudo leer la imagen',
        detail: 'Intenta con otra foto.',
      });
      return;
    }

    this.portfolio.update((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [side]: dataUrl } : row)),
    );
    this.uploadingPortfolioSlot.set(null);
  }

  savePortfolio(): void {
    if (this.savingPortfolio()) {
      return;
    }

    const items = this.portfolio()
      .filter((row) => row.beforePhoto && row.afterPhoto)
      .map((row) => ({
        beforePhoto: row.beforePhoto as string,
        afterPhoto: row.afterPhoto as string,
      }));

    this.savingPortfolio.set(true);
    this.replaceBarberPortfolioUseCase.execute(this.barberId, { items }).subscribe({
      next: (saved) => {
        this.savingPortfolio.set(false);
        this.portfolio.set(saved.map((item) => ({ ...item })));
        this.messageService.add({ severity: 'success', summary: 'Portafolio guardado' });
      },
      error: (error: unknown) => {
        this.savingPortfolio.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo guardar el portafolio',
          detail: apiErrorMessage(error),
        });
      },
    });
  }
}

function byWeekdayThenStart(a: ScheduleRow, b: ScheduleRow): number {
  return a.weekday - b.weekday || minutesOfDay(a.start) - minutesOfDay(b.start);
}
