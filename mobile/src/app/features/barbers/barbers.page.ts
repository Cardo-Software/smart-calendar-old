import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonNote,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';

import { apiErrorMessage } from '../../api/api-error.types';
import { PublicBusinessApi } from '../../api/public-business.api';
import type {
  NextAvailableSlot,
  PublicResource,
} from '../../api/public-business.types';
import { BusinessContextService } from '../../core/services/business-context.service';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { VERTICAL_ICONS } from '../../shared/utils/business-verticals';
import { formatShortDate, toCalendarDay } from '../../shared/utils/calendar-day';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

@Component({
  selector: 'app-barbers',
  imports: [
    IonContent,
    IonHeader,
    IonNote,
    IonTitle,
    IonToolbar,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barbers.page.html',
  styleUrls: ['./barbers.page.scss'],
})
export class BarbersPage {
  private readonly publicApi = inject(PublicBusinessApi);
  private readonly businessContext = inject(BusinessContextService);
  private readonly router = inject(Router);

  readonly vertical = this.businessContext.vertical;
  readonly barbers = signal<PublicResource[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  /**
   * El hueco más próximo de cada barbero, pedido uno a uno después de la
   * lista: es un dato de adorno y no debe retrasar las tarjetas. `null` marca
   * "ya preguntamos y no hay"; ausente, que todavía se está buscando.
   */
  private readonly nextAvailable = signal<
    Record<string, NextAvailableSlot | null>
  >({});

  constructor() {
    addIcons(VERTICAL_ICONS);

    this.load();

    // Un alta, una baja o una cita nueva cambian la lista o su próximo hueco.
    inject(LiveUpdatesService)
      .changes('resources', 'services', 'bookings')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load({ silent: true }));
  }

  initial(name: string): string {
    return name.trim().charAt(0).toUpperCase();
  }

  hasCheckedAvailability(barberId: string): boolean {
    return barberId in this.nextAvailable();
  }

  /** "Hoy · 10:00", "Mañana · 10:00" o "18 sep · 10:00". */
  nextAvailableLabel(barberId: string): string | null {
    const slot = this.nextAvailable()[barberId];

    if (!slot) {
      return null;
    }

    const today = toCalendarDay(new Date());
    const tomorrow = toCalendarDay(new Date(Date.now() + DAY_IN_MS));
    const day =
      slot.date === today
        ? 'Hoy'
        : slot.date === tomorrow
          ? 'Mañana'
          : formatShortDate(slot.date);

    return `${day} · ${slot.startTime}`;
  }

  openPortfolio(barberId: string): void {
    void this.router.navigateByUrl(
      this.businessContext.url('tabs', 'barberos', barberId),
    );
  }

  /** `silent`: el refresco de un cambio, sin esqueleto y sin error a la vista. */
  private load({ silent = false } = {}): void {
    if (!silent) {
      this.isLoading.set(true);
      this.errorMessage.set(null);
    }

    this.publicApi.get(this.businessContext.slug()).subscribe({
      next: (business) => {
        this.businessContext.remember(business);
        this.barbers.set(business.resources);
        this.isLoading.set(false);
        business.resources.forEach((barber) =>
          this.loadNextAvailable(barber.id),
        );
      },
      error: (error: unknown) => {
        if (!silent) {
          this.isLoading.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        }
      },
    });
  }

  private loadNextAvailable(barberId: string): void {
    this.publicApi.nextAvailable(this.businessContext.slug(), barberId).subscribe({
      next: (slot) =>
        this.nextAvailable.update((current) => ({
          ...current,
          [barberId]: slot,
        })),
      error: () =>
        this.nextAvailable.update((current) => ({
          ...current,
          [barberId]: null,
        })),
    });
  }
}
