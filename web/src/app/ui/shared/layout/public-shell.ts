import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { switchMap } from 'rxjs';

import { AuthStore } from '../../../data/auth/auth.store';
import { ReviewPromptStore } from '../../../data/bookings/review-prompt.store';
import { LoyaltyStore } from '../../../data/loyalty/loyalty.store';
import { BusinessChangesService } from '../../../data/public/business-changes.service';
import { PublicBusinessStore } from '../../../data/public/public-business.store';
import { AvatarInitials, BrandLogo } from '../atoms';
import { LoyaltyCelebration, ReviewPrompt } from '../organisms';

/**
 * Marco de la página pública de un negocio y del portal de sus clientes.
 * Carga el negocio por slug una vez y lo comparte con las pantallas hijas.
 * También es donde aparece el anuncio de reseña: da igual a qué pantalla
 * del negocio vuelva el cliente tras su cita.
 */
@Component({
  selector: 'app-public-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    AvatarInitials,
    BrandLogo,
    ReviewPrompt,
    LoyaltyCelebration,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './public-shell.html',
})
export class PublicShell {
  readonly slug = input.required<string>();

  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly auth = inject(AuthStore);
  protected readonly store = inject(PublicBusinessStore);
  protected readonly reviews = inject(ReviewPromptStore);
  protected readonly loyalty = inject(LoyaltyStore);

  /** El cliente logueado pertenece a ESTE negocio (no a otro slug). */
  protected readonly clientHere = computed(
    () => this.auth.isClient() && this.auth.business()?.slug === this.slug(),
  );

  /** Qué visita se está preguntando, para el texto del anuncio. */
  protected readonly reviewDetail = computed(() => {
    const booking = this.reviews.booking();

    return booking ? `${booking.service.name} · ${booking.resource.name}` : null;
  });

  constructor() {
    // Sólo el slug dispara la carga. `load` lee las señales del store, y si
    // se rastrearan, un 404 (negocio vacío, sin cargar) volvería a pedirlo
    // en bucle.
    effect(() => {
      const slug = this.slug();

      untracked(() => this.store.load(slug));
    });

    // El cliente ya está dentro y el negocio tiene enlace de reseñas: se mira
    // si alguna de sus visitas terminó y todavía no le hemos preguntado.
    effect(() => {
      const business = this.store.business();

      if (!business?.googleReviewUrl || !this.clientHere()) {
        return;
      }

      untracked(() => this.reviews.check(business.timezone));
    });

    // Tarjetas de sellos del cliente: el aviso de sello nuevo o de visita
    // gratis sale aquí, en cualquier pantalla del negocio.
    effect(() => {
      const slug = this.slug();
      const clientId = this.clientHere() ? this.auth.user()?.id : null;

      untracked(() => (clientId ? this.loyalty.watch(slug, clientId) : this.loyalty.stop()));
    });

    // Si el negocio cambia su ficha, quién atiende o qué ofrece, se ve sin
    // recargar la página.
    const changes = inject(BusinessChangesService);

    toObservable(this.slug)
      .pipe(
        switchMap((slug) => changes.changes(slug, 'profile', 'resources', 'services')),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.store.refresh());
  }

  /** Se pide confirmación: el botón está junto a otros y es fácil tocarlo. */
  protected logout(): void {
    this.confirmation.confirm({
      header: 'Cerrar sesión',
      message: '¿Quieres cerrar tu sesión?',
      icon: 'pi pi-sign-out',
      acceptLabel: 'Cerrar sesión',
      rejectLabel: 'Cancelar',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => {
        this.reviews.reset();
        this.loyalty.stop();
        this.auth.logout();
        void this.router.navigate(['/n', this.slug()]);
      },
    });
  }
}
