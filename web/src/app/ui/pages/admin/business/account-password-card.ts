import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { PASSWORD_PATTERN } from '../../../../common/validation';

/** El mismo patrón que el atributo `pattern` de los formularios, entero. */
const PASSWORD_REGEX = new RegExp(`^(?:${PASSWORD_PATTERN})$`);
import { AuthService } from '../../../../data/auth/auth.service';
import { AuthStore } from '../../../../data/auth/auth.store';

/**
 * La contraseña opcional del dueño. Se entra con el código del correo; quien
 * quiera se pone una para entrar también con ella, y quien ya la tiene la
 * cambia escribiendo la actual. Cambiarla cierra las demás sesiones.
 */
@Component({
  selector: 'app-account-password-card',
  imports: [FormsModule, ButtonModule, MessageModule, PasswordModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sc-card flex flex-col gap-4 p-5 md:p-6">
      <div>
        <h2 class="text-ink-500 font-bold">Contraseña</h2>
        <p class="text-ink-300 text-sm">
          @if (hasPassword()) {
            Entras con un código que te llega al correo o con tu contraseña.
          } @else {
            Entras con un código que te llega al correo. Si quieres, ponte una contraseña para
            entrar también con ella.
          }
        </p>
      </div>

      @if (!editing()) {
        <div class="flex justify-end">
          <p-button
            [label]="hasPassword() ? 'Cambiar contraseña' : 'Ponerme contraseña'"
            [outlined]="true"
            (onClick)="editing.set(true)"
          />
        </div>
      } @else {
        <form class="flex flex-col gap-4" (ngSubmit)="submit()">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            @if (hasPassword()) {
              <div class="flex flex-col gap-1.5">
                <label for="ap-current">Contraseña actual</label>
                <p-password
                  inputId="ap-current"
                  name="currentPassword"
                  [ngModel]="currentPassword()"
                  (ngModelChange)="currentPassword.set($event)"
                  [toggleMask]="true"
                  [feedback]="false"
                  styleClass="w-full"
                  inputStyleClass="w-full"
                  autocomplete="current-password"
                />
              </div>
            }
            <div class="flex flex-col gap-1.5">
              <label for="ap-new">{{ hasPassword() ? 'Contraseña nueva' : 'Contraseña' }}</label>
              <p-password
                inputId="ap-new"
                name="newPassword"
                [ngModel]="newPassword()"
                (ngModelChange)="newPassword.set($event)"
                [toggleMask]="true"
                [feedback]="false"
                styleClass="w-full"
                inputStyleClass="w-full"
                autocomplete="new-password"
              />
            </div>
          </div>
          <p class="text-xs" [class]="showRuleError() ? 'text-red-600' : 'text-ink-300'">
            Mínimo 8 caracteres con mayúscula, minúscula, número y símbolo.
          </p>
          @if (errorText(); as text) {
            <p-message severity="error" [text]="text" />
          }
          <div class="flex justify-end gap-2">
            <p-button type="button" label="Cancelar" [text]="true" (onClick)="cancel()" />
            <p-button
              type="submit"
              label="Guardar contraseña"
              [loading]="busy()"
              [disabled]="!canSubmit()"
            />
          </div>
        </form>
      }
    </section>
  `,
})
export class AccountPasswordCard {
  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);
  private readonly messages = inject(MessageService);

  /** Las sesiones guardadas antes del código no lo traen: entonces todas tenían. */
  protected readonly hasPassword = computed(() => this.auth.user()?.hasPassword ?? true);
  protected readonly editing = signal(false);
  protected readonly currentPassword = signal('');
  protected readonly newPassword = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  private readonly meetsRules = computed(() => PASSWORD_REGEX.test(this.newPassword()));
  protected readonly showRuleError = computed(
    () => this.newPassword().length > 0 && !this.meetsRules(),
  );
  protected readonly canSubmit = computed(
    () =>
      this.meetsRules() &&
      (!this.hasPassword() || this.currentPassword().length > 0) &&
      !this.busy(),
  );

  /** Los textos generales hablan de iniciar sesión; aquí ya se está dentro. */
  protected readonly errorText = computed(() => {
    const error = this.error();
    if (!error) return null;

    return error.code === 'INVALID_CREDENTIALS'
      ? 'La contraseña actual no es correcta.'
      : errorMessage(error);
  });

  protected submit(): void {
    if (!this.canSubmit()) return;

    this.busy.set(true);
    this.error.set(null);

    this.api
      .changeAccountPassword({
        ...(this.hasPassword() ? { currentPassword: this.currentPassword() } : {}),
        newPassword: this.newPassword(),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.auth.patchUser({ hasPassword: true });
          this.cancel();
          this.messages.add({ severity: 'success', summary: 'Contraseña guardada', life: 2500 });
        },
        error: (error: ApiError) => {
          this.busy.set(false);
          this.error.set(error);
        },
      });
  }

  protected cancel(): void {
    this.editing.set(false);
    this.currentPassword.set('');
    this.newPassword.set('');
    this.error.set(null);
  }
}
