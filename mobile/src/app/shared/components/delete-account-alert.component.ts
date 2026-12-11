import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import {
  IonAlert,
  type AlertButton,
  type AlertInput,
} from '@ionic/angular/standalone';
import type { Observable } from 'rxjs';

import { apiErrorMessage } from '../../api/api-error.types';
import type { DeletionRequestResult } from '../../api/account-deletion.types';

/**
 * Primer paso de eliminar una cuenta: una alerta que explica qué se borra y,
 * si la cuenta tiene contraseña, la pide. Lo normal es que después llegue un
 * correo con el enlace
 * que borra de verdad —se avisa con una segunda alerta—; si el servidor la
 * borra en el momento (cliente sin correo), se avisa con `deleted` para que
 * la pantalla cierre la sesión.
 */
@Component({
  selector: 'app-delete-account-alert',
  imports: [IonAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './delete-account-alert.component.html',
  styleUrls: ['./delete-account-alert.component.scss'],
})
export class DeleteAccountAlertComponent {
  readonly isOpen = model(false);
  readonly header = input('Eliminar mi cuenta');
  /** Qué se borra exactamente, dicho con las palabras de quien lo pide. */
  readonly message = input.required<string>();
  readonly confirmLabel = input('Eliminar');
  /** Quien entra sólo con el código no tiene contraseña que escribir. */
  readonly requiresPassword = input(true);
  /** La llamada al API con la contraseña, si la hay. */
  readonly request =
    input.required<
      (password?: string) => Observable<DeletionRequestResult>
    >();

  /** El servidor la borró en el momento: la pantalla cierra la sesión. */
  readonly deleted = output<void>();

  readonly isSubmitting = signal(false);
  readonly result = signal<{ header: string; message: string } | null>(null);

  readonly inputs = computed<AlertInput[]>(() =>
    this.requiresPassword()
      ? [
          {
            name: 'password',
            type: 'password',
            placeholder: 'Tu contraseña',
            attributes: { autocomplete: 'current-password' },
          },
        ]
      : [],
  );

  readonly buttons = computed<AlertButton[]>(() => [
    { text: 'Cancelar', role: 'cancel' },
    {
      text: this.confirmLabel(),
      role: 'destructive',
      // Sin contraseña la alerta se queda abierta: no hay nada que mandar.
      handler: (data: { password?: string } | undefined) => {
        if (!this.requiresPassword()) {
          this.submit();
          return true;
        }

        const password = data?.password?.trim() ?? '';

        if (!password) {
          return false;
        }

        this.submit(password);
        return true;
      },
    },
  ]);

  readonly resultButtons: AlertButton[] = [{ text: 'Entendido', role: 'cancel' }];

  private submit(password?: string): void {
    this.isSubmitting.set(true);

    this.request()(password).subscribe({
      next: (result) => {
        this.isSubmitting.set(false);

        if (result.status === 'DELETED') {
          this.deleted.emit();
          return;
        }

        this.result.set({
          header: 'Revisa tu correo',
          message: `Te mandamos un enlace a ${result.email}. Ábrelo para terminar; vale una hora. Si no lo abres, no se borra nada.`,
        });
      },
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        this.result.set({
          header: 'No se pudo',
          message: apiErrorMessage(error),
        });
      },
    });
  }
}
