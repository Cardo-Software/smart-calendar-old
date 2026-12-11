import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import type { BarberView, NextAvailableSlot } from '../../../../api/barbers.api';
import { apiErrorMessage } from '../../../../core/http/api-error-message';
import {
  GetNextAvailableSlotUseCase,
  ListBarbersUseCase,
} from '../../../../domain/barbers/use-cases';
import { initials } from '../../../shared/initials';
import { SkeletonCardsComponent } from '../../../shared/skeleton';

/** undefined: aún buscando; null: no hay hueco en las próximas dos semanas. */
type NextAvailableByBarber = Record<string, NextAvailableSlot | null | undefined>;

function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * Catálogo de barberos para un cliente ya autenticado: tocar una tarjeta
 * lleva a su portafolio (fotos antes/después), no a agendar directamente.
 */
@Component({
  selector: 'app-cliente-barbers-list',
  imports: [SkeletonCardsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barbers-list.html',
})
export class ClienteBarbersList {
  private readonly listBarbersUseCase = inject(ListBarbersUseCase);
  private readonly getNextAvailableSlotUseCase = inject(GetNextAvailableSlotUseCase);
  private readonly router = inject(Router);

  protected readonly barbers = signal<BarberView[]>([]);
  protected readonly loadingBarbers = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly nextAvailableByBarber = signal<NextAvailableByBarber>({});
  protected readonly initials = initials;

  constructor() {
    this.listBarbersUseCase.execute().subscribe({
      next: (barbers) => {
        this.barbers.set(barbers);
        this.loadingBarbers.set(false);
        for (const barber of barbers) {
          this.loadNextAvailable(barber.id);
        }
      },
      error: (err: unknown) => {
        this.errorMessage.set(apiErrorMessage(err));
        this.loadingBarbers.set(false);
      },
    });
  }

  private loadNextAvailable(barberId: string): void {
    this.getNextAvailableSlotUseCase.execute(barberId).subscribe({
      next: (slot) => this.nextAvailableByBarber.update((map) => ({ ...map, [barberId]: slot })),
      error: () => this.nextAvailableByBarber.update((map) => ({ ...map, [barberId]: null })),
    });
  }

  /** Texto corto tipo "Hoy · 15:00" / "Mañana · 09:00" / "2026-09-20 · 09:00". */
  nextAvailableLabel(barberId: string): string | null {
    const slot = this.nextAvailableByBarber()[barberId];
    if (!slot) {
      return null;
    }

    const today = toDateString(new Date());
    const tomorrow = toDateString(new Date(Date.now() + 24 * 60 * 60 * 1000));

    const day =
      slot.date === today ? 'Hoy' : slot.date === tomorrow ? 'Mañana' : slot.date;

    return `${day} · ${slot.startTime}`;
  }

  hasCheckedAvailability(barberId: string): boolean {
    return this.nextAvailableByBarber()[barberId] !== undefined;
  }

  openPortfolio(barberId: string): void {
    void this.router.navigate(['/cliente/barberos', barberId]);
  }
}
