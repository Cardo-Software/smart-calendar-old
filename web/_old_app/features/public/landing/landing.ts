import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import type { AppointmentView } from '../../../api/appointments.api';
import type { BarberView, NextAvailableSlot } from '../../../api/barbers.api';
import type { PendingBookingDraft } from '../../../core/booking/pending-booking-draft';
import { PendingBookingStorageService } from '../../../core/booking/pending-booking-storage.service';
import { apiErrorMessage } from '../../../core/http/api-error-message';
import {
  GetNextAvailableSlotUseCase,
  ListBarbersUseCase,
} from '../../../domain/barbers/use-cases';
import { initials } from '../../shared/initials';
import { BarberIllustration } from '../../shared/barber-illustration';
import { BookingForm } from '../../shared/booking-form/booking-form';
import { SkeletonCardsComponent } from '../../shared/skeleton';

/** undefined: aún buscando; null: no hay hueco en las próximas dos semanas. */
type NextAvailableByBarber = Record<string, NextAvailableSlot | null | undefined>;

function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * Página de entrada para quien no ha iniciado sesión: catálogo de barberos y
 * flujo de reserva completo, pero confirmar la cita exige cuenta — ahí se
 * guarda lo elegido y se pide login/registro en vez de fallar en silencio.
 */
@Component({
  selector: 'app-landing',
  imports: [
    RouterLink,
    ButtonModule,
    DialogModule,
    BarberIllustration,
    BookingForm,
    SkeletonCardsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing.html',
})
export class Landing {
  private readonly listBarbersUseCase = inject(ListBarbersUseCase);
  private readonly getNextAvailableSlotUseCase = inject(GetNextAvailableSlotUseCase);
  private readonly pendingBookingStorage = inject(PendingBookingStorageService);
  private readonly router = inject(Router);

  protected readonly barbers = signal<BarberView[]>([]);
  protected readonly loadingBarbers = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly nextAvailableByBarber = signal<NextAvailableByBarber>({});
  protected readonly authRequiredDialogVisible = signal(false);
  protected readonly selectedBarberId = signal<string | null>(null);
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

  selectBarber(barberId: string): void {
    this.selectedBarberId.set(barberId);
    this.scrollToBooking();
  }

  scrollToBooking(): void {
    document
      .getElementById('booking-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onAuthRequired(draft: PendingBookingDraft): void {
    this.pendingBookingStorage.save(draft);
    this.authRequiredDialogVisible.set(true);
  }

  onAppointmentCreated(_appointment: AppointmentView): void {
    // No debería ocurrir: submit() exige sesión antes de llegar aquí. Se deja
    // como salida segura por si algún día esta vista se usa ya autenticada.
    void this.router.navigateByUrl('/cliente');
  }
}
