import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';

/**
 * Lo que se ve cuando una lista no tiene nada: un icono de lo que falta, una
 * frase que lo dice y, si la hay, la acción que lo arregla —el botón va como
 * contenido, y lo estiliza la pantalla que lo pone—.
 *
 * Una línea gris suelta en medio del fondo se lee como un fallo de carga; con
 * el icono y el titular se lee como lo que es: que todavía no hay nada.
 */
@Component({
  selector: 'app-empty-state',
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './empty-state.component.html',
  styleUrls: ['./empty-state.component.scss'],
})
export class EmptyStateComponent {
  /** Nombre de ionicon; lo registra con `addIcons` la pantalla que lo usa. */
  readonly icon = input.required<string>();
  /** Qué falta, en una frase corta: "Todavía no hay clientes". */
  readonly heading = input.required<string>();
  /** Por qué, o qué hacer para que aparezca algo. */
  readonly message = input('');
}
