import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { IonIcon, IonRouterOutlet, IonToast } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  closeOutline,
  eyeOutline,
  informationCircleOutline,
  personCircleOutline,
} from 'ionicons/icons';

import { ClientPreviewService } from '../../core/services/client-preview.service';

/**
 * El marco de la vista de cliente. No enseña nada propio: pone la barra que
 * dice dónde se está y cómo salir, y debajo deja que el router pinte las
 * pantallas del cliente tal cual.
 *
 * La barra está siempre a la vista, pase lo que pase debajo. Sin ella, el
 * escaparate del cliente es idéntico al de verdad y nada le recuerda al dueño
 * que sigue en su panel, ni que ahí no se guarda nada. Y dice también con qué
 * se está mirando: sin sesión, como quien abre el enlace, o con la del
 * cliente de ejemplo.
 */
@Component({
  selector: 'app-client-preview',
  imports: [IonIcon, IonRouterOutlet, IonToast],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './client-preview.page.html',
  styleUrls: ['./client-preview.page.scss'],
})
export class ClientPreviewPage {
  private readonly clientPreview = inject(ClientPreviewService);

  readonly isSignedIn = this.clientPreview.isSignedIn;

  readonly hint = computed(() =>
    this.isSignedIn()
      ? 'Con la sesión de un cliente de ejemplo. Nada se guarda.'
      : 'Así te ven tus clientes. Nada se guarda.',
  );

  /** Lo que acaba de pasar en vez de lo que haría un cliente. */
  readonly notice = this.clientPreview.notice;

  constructor() {
    addIcons({
      closeOutline,
      eyeOutline,
      informationCircleOutline,
      personCircleOutline,
    });
  }

  exit(): void {
    this.clientPreview.exit();
  }

  dismissNotice(): void {
    this.clientPreview.dismissNotice();
  }
}
