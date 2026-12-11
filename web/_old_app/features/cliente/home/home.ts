import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import type { BusinessProfileView } from '../../../api/business.api';
import { apiErrorMessage } from '../../../core/http/api-error-message';
import { GetBusinessProfileUseCase } from '../../../domain/business/use-cases';
import { SkeletonLinesComponent } from '../../shared/skeleton';

/**
 * Script del widget de reseñas de Google (Elfsight). Busca en el DOM el div
 * con la clase de la app —`elfsight-app-<id>`, en la plantilla— y lo rellena.
 */
const REVIEWS_WIDGET_SRC = 'https://elfsightcdn.com/platform.js';

/**
 * Primera pantalla al entrar como cliente: la foto del local y el mensaje de
 * bienvenida que el administrador edita desde su perfil de negocio, más los
 * dos únicos caminos que interesan aquí — agendar y dejar reseña.
 *
 * Los textos son opcionales en la API (nadie los ha configurado al estrenar),
 * así que cada hueco cae a un valor por defecto en vez de quedarse vacío.
 */
@Component({
  selector: 'app-cliente-home',
  imports: [RouterLink, ButtonModule, DialogModule, SkeletonLinesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // El componente es el hueco entero: sin esto queda como una caja al alto de
  // su contenido y la foto no llega al borde inferior.
  host: { class: 'flex min-h-full w-full flex-1 flex-col' },
  templateUrl: './home.html',
})
export class ClienteHome {
  private readonly getBusinessProfileUseCase = inject(GetBusinessProfileUseCase);

  protected readonly profile = signal<BusinessProfileView | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly reviewsDialogVisible = signal(false);

  protected readonly headline = computed(
    () => this.profile()?.headline?.trim() || this.profile()?.name || 'Bienvenido',
  );

  protected readonly description = computed(
    () =>
      this.profile()?.description?.trim() ||
      'Reserva tu cita en un minuto: elige barbero, servicio y horario.',
  );

  constructor() {
    this.getBusinessProfileUseCase.execute().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(apiErrorMessage(error));
        this.loading.set(false);
      },
    });
  }

  /**
   * Las reseñas se ven sin salir de la app: el widget vive en un diálogo que
   * sólo se monta al abrirlo, y su script se pide la primera vez que hace
   * falta — así no pesa en la carga de quien nunca lo abre.
   */
  openReviews(): void {
    this.loadReviewsWidgetScript();
    this.reviewsDialogVisible.set(true);
  }

  private loadReviewsWidgetScript(): void {
    if (document.querySelector(`script[src="${REVIEWS_WIDGET_SRC}"]`)) {
      return;
    }

    const script = document.createElement('script');
    script.src = REVIEWS_WIDGET_SRC;
    script.async = true;
    document.head.appendChild(script);
  }
}
