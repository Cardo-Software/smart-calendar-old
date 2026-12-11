import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';

import { ColorSchemeService } from './core/services/color-scheme.service';
import { VerticalThemeService } from './core/services/vertical-theme.service';

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent {
  constructor() {
    // El color del giro sigue a la pantalla durante toda la vida de la app.
    inject(VerticalThemeService);
    // Y el modo claro u oscuro, el que eligió la persona o el del teléfono.
    inject(ColorSchemeService);
  }
}
