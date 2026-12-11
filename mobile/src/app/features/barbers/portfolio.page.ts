import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonTitle,
  IonToolbar,
  NavController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  chevronBackOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { PublicBusinessApi } from '../../api/public-business.api';
import type {
  PortfolioItem,
  PublicResource,
} from '../../api/public-business.types';
import { BusinessContextService } from '../../core/services/business-context.service';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { VERTICAL_ICONS } from '../../shared/utils/business-verticals';

/**
 * El trabajo de un barbero: su ficha y los antes y después que ha publicado.
 * El id llega de la ruta por `withComponentInputBinding`.
 */
@Component({
  selector: 'app-portfolio',
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonNote,
    IonTitle,
    IonToolbar,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio.page.html',
  styleUrls: ['./portfolio.page.scss'],
})
export class PortfolioPage {
  private readonly publicApi = inject(PublicBusinessApi);
  private readonly businessContext = inject(BusinessContextService);
  private readonly router = inject(Router);
  private readonly nav = inject(NavController);

  readonly barberId = input.required<string>();

  readonly barber = signal<PublicResource | null>(null);
  readonly items = signal<PortfolioItem[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly vertical = this.businessContext.vertical;

  readonly specialty = computed(
    () => this.barber()?.description || this.vertical().resourceOne,
  );

  constructor() {
    addIcons({ ...VERTICAL_ICONS, calendarOutline, chevronBackOutline });

    effect(() => this.load(this.barberId()));

    // La foto, la especialidad o el portafolio los cambia el negocio en su ficha.
    inject(LiveUpdatesService)
      .changes('resources')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load(this.barberId(), { silent: true }));
  }

  initial(name: string): string {
    return name.trim().charAt(0).toUpperCase();
  }

  /**
   * Con `NavController` y no con `Router`: navegar por URL cuenta como ir
   * hacia delante y la pantalla entra deslizándose desde la derecha, que es
   * justo lo contrario de lo que hace este botón. `navigateBack` marca la
   * dirección y la animación se reproduce al revés, como en cualquier app
   * del teléfono.
   */
  goBack(): void {
    void this.nav.navigateBack(this.businessContext.url('tabs', 'barberos'));
  }

  /**
   * Se lleva el barbero puesto: el asistente no vuelve a preguntar por él
   * —acaba de elegirlo aquí— y arranca en el servicio o, si sólo ofrece uno,
   * directamente en el calendario.
   */
  bookWithBarber(): void {
    void this.router.navigate([this.businessContext.url('tabs', 'reservar')], {
      queryParams: { barberId: this.barberId() },
    });
  }

  /** `silent`: el refresco de un cambio, sin esqueleto y sin error a la vista. */
  private load(barberId: string, { silent = false } = {}): void {
    if (!silent) {
      this.isLoading.set(true);
      this.errorMessage.set(null);
    }

    // El escaparate no tiene ficha suelta por recurso: la lista entera viene
    // en una llamada y de ahí se saca el barbero que toca.
    this.publicApi.get(this.businessContext.slug()).subscribe({
      next: (business) => {
        this.businessContext.remember(business);
        this.barber.set(
          business.resources.find((resource) => resource.id === barberId) ??
            null,
        );
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        if (!silent) {
          this.isLoading.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        }
      },
    });

    this.publicApi.portfolio(this.businessContext.slug(), barberId).subscribe({
      next: (items) => this.items.set(items),
      error: () => {
        if (!silent) {
          this.items.set([]);
        }
      },
    });
  }
}
