import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';

import { VerticalThemeService } from './core/theme/vertical-theme.service';

/**
 * Raíz: sólo el outlet y los overlays globales (toast, confirmación). Arranca
 * el color por giro, que vive lo que vive la app.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, ConfirmDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />
    <p-toast position="top-right" />
    <p-confirmdialog [style]="{ width: '26rem' }" [breakpoints]="{ '640px': '94vw' }" />
  `,
})
export class App {
  constructor() {
    inject(VerticalThemeService);
  }
}
