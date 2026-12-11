import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  IonAlert,
  IonIcon,
  IonLabel,
  IonTabBar,
  IonTabButton,
  IonTabs,
} from '@ionic/angular/standalone';
import type { AlertButton } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  add,
  calendar,
  calendarOutline,
  home,
  homeOutline,
  person,
  personOutline,
} from 'ionicons/icons';

import { PublicBusinessApi } from '../../api/public-business.api';
import type { PublicBusiness } from '../../api/public-business.types';
import { ReviewPromptService } from '../../core/booking/review-prompt.service';
import { BusinessContextService } from '../../core/services/business-context.service';
import {
  VERTICAL_ICONS,
  VERTICAL_ICONS_SELECTED,
} from '../../shared/utils/business-verticals';

/**
 * Cascarón de navegación: declara los destinos de primer nivel y deja que el
 * router pinte cada uno dentro. Como el de la web, es también donde se invita
 * al cliente a calificar su última visita cuando vuelve a la app.
 */
@Component({
  selector: 'app-tabs',
  imports: [IonAlert, IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabs.page.html',
  styleUrls: ['./tabs.page.scss'],
})
export class TabsPage {
  private readonly businessContext = inject(BusinessContextService);
  private readonly publicApi = inject(PublicBusinessApi);

  readonly reviews = inject(ReviewPromptService);
  readonly vertical = this.businessContext.vertical;

  private readonly business = signal<PublicBusiness | null>(null);

  /** Qué visita se pregunta, para la línea pequeña de la invitación. */
  readonly reviewDetail = computed(() => {
    const booking = this.reviews.booking();

    return booking ? `${booking.service.name} · ${booking.resource.name}` : '';
  });

  readonly reviewMessage = computed(
    () =>
      `Califica a ${this.business()?.name ?? ''} en Google Maps. Te toma un ` +
      'minuto y ayuda a que otros lo encuentren.',
  );

  readonly reviewButtons: AlertButton[] = [
    { text: 'Quizá después', role: 'cancel' },
    { text: 'Calificar en Google', handler: () => this.openReviews() },
  ];

  constructor() {
    // Cada pestaña lleva su icono dos veces, hueco y relleno: el relleno es
    // el de la elegida, como en iOS (ver `.tab-bar__icon` en global.scss).
    addIcons({
      ...VERTICAL_ICONS,
      ...VERTICAL_ICONS_SELECTED,
      add,
      calendar,
      calendarOutline,
      home,
      homeOutline,
      person,
      personOutline,
    });

    // El cliente ya está dentro: si el negocio tiene enlace de reseñas, se
    // mira si alguna de sus visitas terminó y todavía no se le preguntó.
    this.publicApi.get(this.businessContext.slug()).subscribe({
      next: (business) => {
        this.business.set(business);

        if (business.googleReviewUrl && this.businessContext.isClientHere()) {
          this.reviews.check();
        }
      },
      // Sin escaparate no hay enlace al que mandarlo: no se pregunta.
      error: () => this.business.set(null),
    });
  }

  private openReviews(): void {
    const url = this.business()?.googleReviewUrl;

    if (url) {
      window.open(url, '_blank', 'noopener');
    }
  }
}
