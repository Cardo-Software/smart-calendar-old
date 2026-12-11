import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  IonIcon,
  IonLabel,
  IonTabBar,
  IonTabButton,
  IonTabs,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  calendar,
  calendarOutline,
  grid,
  gridOutline,
  people,
  peopleOutline,
  storefront,
  storefrontOutline,
} from 'ionicons/icons';

import { SessionService } from '../../core/services/session.service';
import {
  VERTICAL_ICONS,
  VERTICAL_ICONS_SELECTED,
  businessVertical,
} from '../../shared/utils/business-verticals';

/**
 * Cascarón del panel del negocio. Sin lógica propia: sólo declara los
 * destinos y deja que el router pinte cada uno dentro.
 *
 * La web reparte el panel en seis entradas de barra lateral; en una barra de
 * teléfono no caben seis sin apretarlas, así que el catálogo de servicios se
 * llega desde Negocio —que es donde vive la configuración del local— y las
 * cinco pestañas se quedan para lo que se usa a diario.
 */
@Component({
  selector: 'app-admin-tabs',
  imports: [IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-tabs.page.html',
  styleUrls: ['./admin-tabs.page.scss'],
})
export class AdminTabsPage {
  private readonly session = inject(SessionService);

  /** La pestaña de recursos se llama y se ve como el giro: "Mesas", cubiertos. */
  readonly vertical = computed(() =>
    businessVertical(this.session.business()?.type),
  );

  constructor() {
    // Cada pestaña lleva su icono dos veces, hueco y relleno: el relleno es
    // el de la elegida, como en iOS (ver `.tab-bar__icon` en global.scss).
    addIcons({
      ...VERTICAL_ICONS,
      ...VERTICAL_ICONS_SELECTED,
      calendar,
      calendarOutline,
      grid,
      gridOutline,
      people,
      peopleOutline,
      storefront,
      storefrontOutline,
    });
  }
}
