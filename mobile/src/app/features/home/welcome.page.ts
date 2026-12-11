import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonNote,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { calendarOutline, imageOutline, starOutline } from 'ionicons/icons';

import { BusinessContextService } from '../../core/services/business-context.service';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { BusinessShowcase } from './business-showcase';

/**
 * La puerta de la app para quien todavía no tiene cuenta: la misma ficha del
 * local que ve un cliente —foto, titular, descripción, reseñas— y el mismo
 * botón de agendar.
 *
 * Agendar es lo que trae a la gente aquí, así que el botón lleva al asistente
 * de siempre y no a un formulario de entrada. La cuenta se pide al final, al
 * confirmar, que es cuando de verdad hace falta.
 *
 * Es también lo primero que ve el dueño en la vista de cliente del panel. Ahí
 * se ve igual; sólo cambia que entrar lo hace como un cliente de ejemplo, y
 * que ir a la portada se explica en vez de hacerse, para no sacarlo del
 * panel.
 */
@Component({
  selector: 'app-welcome',
  imports: [IonButton, IonContent, IonIcon, IonNote, SkeletonComponent],
  providers: [BusinessShowcase],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss'],
})
export class WelcomePage {
  private readonly showcase = inject(BusinessShowcase);
  private readonly router = inject(Router);
  private readonly businessContext = inject(BusinessContextService);
  private readonly clientPreview = inject(ClientPreviewService);

  readonly isLoading = this.showcase.isLoading;
  readonly errorMessage = this.showcase.errorMessage;
  readonly headline = this.showcase.headline;
  readonly description = this.showcase.description;
  readonly photo = this.showcase.photo;
  readonly reviewUrl = this.showcase.reviewUrl;

  constructor() {
    addIcons({ calendarOutline, imageOutline, starOutline });
    this.showcase.load();
  }

  goToBooking(): void {
    void this.router.navigateByUrl(this.businessContext.url('reservar'));
  }

  /**
   * La marca lleva a la portada, como el pie de la página pública en la web.
   * Al dueño que abre su enlace, el guard de la portada lo devuelve a su
   * panel.
   */
  goToPlatform(): void {
    if (
      this.clientPreview.intercepts(
        'Aquí tu cliente iría a la portada de Smart Calendar.',
      )
    ) {
      return;
    }

    void this.router.navigateByUrl('/');
  }

  /**
   * En la vista de cliente no hay cuenta con la que entrar: se entra como el
   * cliente de ejemplo y se va a sus pestañas, que es a donde llega un
   * cliente de verdad al iniciar sesión.
   */
  goToLogin(): void {
    if (this.clientPreview.isActive()) {
      this.clientPreview.signIn();
      void this.router.navigateByUrl(this.businessContext.url('tabs'));
      return;
    }

    void this.router.navigateByUrl(this.businessContext.url('login'));
  }

  openReviews(): void {
    this.showcase.openReviews();
  }
}
