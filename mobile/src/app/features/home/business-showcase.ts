import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { apiErrorMessage } from '../../api/api-error.types';
import { PublicBusinessApi } from '../../api/public-business.api';
import type { PublicBusiness } from '../../api/public-business.types';
import { BusinessContextService } from '../../core/services/business-context.service';
import { LiveUpdatesService } from '../../core/services/live-updates.service';

/**
 * El escaparate del local tal y como lo enseñan las dos caras de la pantalla
 * de inicio: la del cliente con sesión y la bienvenida del visitante.
 *
 * Vive aparte de las páginas porque los textos de reserva —el titular y la
 * descripción que se usan cuando el negocio no ha escrito los suyos— son los
 * mismos en las dos, y en dos copias acabarían diciendo cosas distintas.
 *
 * Una sola llamada trae la ficha, los recursos y el catálogo, así que lo que
 * se carga aquí le sirve también a quien necesite la lista de quién atiende.
 *
 * No es `providedIn: 'root'`: cada página la provee y pide su propia carga,
 * que el negocio puede haber cambiado la foto mientras tanto. Y si la cambia
 * con la pantalla abierta, se refresca sola.
 */
@Injectable()
export class BusinessShowcase {
  private readonly publicApi = inject(PublicBusinessApi);
  private readonly businessContext = inject(BusinessContextService);

  private readonly businessSignal = signal<PublicBusiness | null>(null);
  private readonly isLoadingSignal = signal(true);
  private readonly errorMessageSignal = signal<string | null>(null);

  readonly business = this.businessSignal.asReadonly();
  readonly isLoading = this.isLoadingSignal.asReadonly();
  readonly errorMessage = this.errorMessageSignal.asReadonly();

  /** Quién atiende, y qué se puede pedir. */
  readonly resources = computed(() => this.businessSignal()?.resources ?? []);
  readonly services = computed(() => this.businessSignal()?.services ?? []);

  /** Sin titular propio, el nombre del negocio hace de titular. */
  readonly headline = computed(
    () =>
      this.businessSignal()?.headline ||
      this.businessSignal()?.name ||
      'Reserva tu cita',
  );

  readonly description = computed(
    () =>
      this.businessSignal()?.description ||
      'Agenda tu cita en segundos.',
  );

  readonly photo = computed(() => this.businessSignal()?.photo ?? null);

  readonly reviewUrl = computed(
    () => this.businessSignal()?.googleReviewUrl ?? null,
  );

  constructor() {
    inject(LiveUpdatesService)
      .changes('profile', 'resources', 'services')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load({ silent: true }));
  }

  /**
   * `silent` es el refresco que pide el negocio al cambiar algo: sin
   * esqueleto de carga, y si falla se queda lo que ya se veía.
   */
  load({ silent = false } = {}): void {
    if (!silent) {
      this.isLoadingSignal.set(true);
      this.errorMessageSignal.set(null);
    }

    this.publicApi.get(this.businessContext.slug()).subscribe({
      next: (business) => {
        this.businessSignal.set(business);
        this.businessContext.remember(business);
        this.isLoadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (!silent) {
          this.isLoadingSignal.set(false);
          this.errorMessageSignal.set(apiErrorMessage(error));
        }
      },
    });
  }

  /** Las reseñas viven en Google: se abren fuera de la app. */
  openReviews(): void {
    const url = this.reviewUrl();

    if (url) {
      window.open(url, '_blank', 'noopener');
    }
  }
}
