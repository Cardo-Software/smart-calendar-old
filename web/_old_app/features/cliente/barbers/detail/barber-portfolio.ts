import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ImageModule } from 'primeng/image';

import type { AppointmentView } from '../../../../api/appointments.api';
import type {
  BarberDetailView,
  NextAvailableSlot,
  PortfolioItem,
} from '../../../../api/barbers.api';
import { apiErrorMessage } from '../../../../core/http/api-error-message';
import {
  GetBarberPortfolioUseCase,
  GetBarberUseCase,
  GetNextAvailableSlotUseCase,
} from '../../../../domain/barbers/use-cases';
import { initials } from '../../../shared/initials';
import { BookingForm } from '../../../shared/booking-form/booking-form';
import { SkeletonLinesComponent } from '../../../shared/skeleton';

function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * "Portafolio" de un barbero: su foto y los pares antes/después que el
 * administrador publicó, más un acceso directo a agendar con él (el
 * combobox del formulario queda bloqueado en este barbero).
 */
@Component({
  selector: 'app-cliente-barber-portfolio',
  imports: [ButtonModule, DialogModule, ImageModule, BookingForm, SkeletonLinesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barber-portfolio.html',
})
export class ClienteBarberPortfolio implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly getBarberUseCase = inject(GetBarberUseCase);
  private readonly getBarberPortfolioUseCase = inject(GetBarberPortfolioUseCase);
  private readonly getNextAvailableSlotUseCase = inject(GetNextAvailableSlotUseCase);

  protected readonly initials = initials;
  protected barberId = '';

  protected readonly barber = signal<BarberDetailView | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly portfolio = signal<PortfolioItem[]>([]);
  protected readonly portfolioLoading = signal(true);

  protected readonly nextAvailable = signal<NextAvailableSlot | null | undefined>(undefined);
  protected readonly bookingDialogVisible = signal(false);

  ngOnInit(): void {
    this.barberId = this.route.snapshot.paramMap.get('barberId') ?? '';
    this.load();
    this.loadPortfolio();
    this.loadNextAvailable();
  }

  private load(): void {
    this.loading.set(true);
    this.getBarberUseCase.execute(this.barberId).subscribe({
      next: (barber) => {
        this.barber.set(barber);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private loadPortfolio(): void {
    this.portfolioLoading.set(true);
    this.getBarberPortfolioUseCase.execute(this.barberId).subscribe({
      next: (items) => {
        this.portfolio.set(items);
        this.portfolioLoading.set(false);
      },
      error: () => this.portfolioLoading.set(false),
    });
  }

  private loadNextAvailable(): void {
    this.getNextAvailableSlotUseCase.execute(this.barberId).subscribe({
      next: (slot) => this.nextAvailable.set(slot),
      error: () => this.nextAvailable.set(null),
    });
  }

  /** Texto corto tipo "Hoy · 15:00" / "Mañana · 09:00" / "2026-09-20 · 09:00". */
  nextAvailableLabel(): string | null {
    const slot = this.nextAvailable();
    if (!slot) {
      return null;
    }

    const today = toDateString(new Date());
    const tomorrow = toDateString(new Date(Date.now() + 24 * 60 * 60 * 1000));

    const day =
      slot.date === today ? 'Hoy' : slot.date === tomorrow ? 'Mañana' : slot.date;

    return `${day} · ${slot.startTime}`;
  }

  goBack(): void {
    void this.router.navigateByUrl('/cliente/barberos');
  }

  onAppointmentCreated(_appointment: AppointmentView): void {
    this.bookingDialogVisible.set(false);
    void this.router.navigateByUrl('/cliente/citas');
  }
}
