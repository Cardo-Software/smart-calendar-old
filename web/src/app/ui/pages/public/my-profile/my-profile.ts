import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';

import { fieldErrors, type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { trackChanges } from '../../../../common/track-changes';
import { AuthStore } from '../../../../data/auth/auth.store';
import { MeService } from '../../../../data/me/me.service';
import { AvatarInitials, Skeleton } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';
import { DeleteAccountDialog } from '../../../shared/organisms';

/** Datos del cliente dentro del negocio y cambio de contraseña. */
@Component({
  selector: 'app-my-profile',
  imports: [
    FormsModule,
    ButtonModule,
    InputTextModule,
    MessageModule,
    PasswordModule,
    AvatarInitials,
    Skeleton,
    PageHeader,
    DeleteAccountDialog,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Mi perfil" subtitle="Tus datos en este negocio." />

    @if (loading()) {
      <app-skeleton [count]="2" height="8rem" />
    } @else {
      <div class="sc-enter grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form class="sc-card flex flex-col gap-4 p-5 md:p-6" (ngSubmit)="saveInfo()">
          <div class="flex items-center gap-3">
            <app-avatar [name]="name() || '?'" size="lg" />
            <h2 class="text-ink-500 font-bold">Mis datos</h2>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="mp-name">Nombre</label>
            <input
              pInputText
              id="mp-name"
              name="name"
              class="w-full"
              maxlength="120"
              [ngModel]="name()"
              (ngModelChange)="name.set($event)"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="mp-phone">Teléfono</label>
            <input
              pInputText
              id="mp-phone"
              name="phone"
              class="w-full"
              inputmode="tel"
              [ngModel]="phone()"
              (ngModelChange)="phone.set($event)"
            />
            @if (fieldError()['phone']) {
              <p class="text-xs text-red-600">
                De 8 a 15 dígitos. Si el negocio ya te tenía registrado con este teléfono, tu
                historial se conserva.
              </p>
            }
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="mp-email">Correo electrónico</label>
            <input
              pInputText
              id="mp-email"
              name="email"
              type="email"
              class="w-full"
              required
              [ngModel]="email()"
              (ngModelChange)="email.set($event)"
            />
            @if (savedEmail() && !emailVerified()) {
              <div class="flex flex-col gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                <span>
                  <strong>Sin confirmar.</strong> Escribe el código que te mandamos a
                  {{ savedEmail() }} para recibir los avisos y recordatorios de tus citas.
                </span>
                <div class="flex gap-2">
                  <input
                    pInputText
                    aria-label="Código del correo"
                    name="verifyCode"
                    class="w-full text-center font-mono tracking-[0.3em]"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    placeholder="123456"
                    [ngModel]="code()"
                    (ngModelChange)="onCodeChange($event)"
                    (keydown.enter)="$event.preventDefault(); verifyEmail()"
                  />
                  <p-button
                    type="button"
                    label="Confirmar"
                    [outlined]="true"
                    [loading]="verifying()"
                    [disabled]="code().length !== 6"
                    (onClick)="verifyEmail()"
                  />
                </div>
                @if (verifyErrorKey(); as key) {
                  <span class="font-semibold text-red-700">{{ key }}</span>
                }
                @if (resent()) {
                  <span class="font-semibold">Listo, te mandamos uno nuevo.</span>
                } @else {
                  <button
                    type="button"
                    class="self-start font-semibold text-amber-900 underline"
                    [disabled]="resending()"
                    (click)="resendVerification()"
                  >
                    Reenviar código
                  </button>
                }
              </div>
            } @else {
              <p class="text-ink-300 text-xs">Con él entras, y te avisamos aquí de tus citas.</p>
            }
          </div>
          @if (infoErrorKey(); as key) {
            <p-message severity="error" [text]="key" />
          }
          <div class="flex justify-end">
            <p-button
              type="submit"
              label="Guardar"
              [loading]="busy() === 'info'"
              [disabled]="
                !infoChanges.dirty() || name().trim().length < 2 || email().trim().length === 0
              "
            />
          </div>
        </form>

        <form class="sc-card flex flex-col gap-4 p-5 md:p-6" (ngSubmit)="savePassword()">
          <div>
            <h2 class="text-ink-500 font-bold">Contraseña</h2>
            <p class="text-ink-300 mt-1 text-xs">
              @if (hasPassword()) {
                Entras con un código o con tu contraseña.
              } @else {
                Entras con un código que te llega al correo. Si quieres, ponte una contraseña para
                entrar también con ella.
              }
            </p>
          </div>
          @if (hasPassword()) {
            <div class="flex flex-col gap-1.5">
              <label for="mp-current">Contraseña actual</label>
              <p-password
                inputId="mp-current"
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
            <label for="mp-new">{{ hasPassword() ? 'Nueva contraseña' : 'Contraseña' }}</label>
            <p-password
              inputId="mp-new"
              name="newPassword"
              [ngModel]="newPassword()"
              (ngModelChange)="newPassword.set($event)"
              [toggleMask]="true"
              [feedback]="false"
              styleClass="w-full"
              inputStyleClass="w-full"
              autocomplete="new-password"
            />
            <p class="text-ink-300 text-xs">
              Mínimo 8 caracteres con mayúscula, minúscula, número y símbolo.
            </p>
          </div>
          @if (passwordErrorKey(); as key) {
            <p-message severity="error" [text]="key" />
          }
          <div class="flex justify-end">
            <p-button
              type="submit"
              [label]="hasPassword() ? 'Cambiar contraseña' : 'Ponerme contraseña'"
              [loading]="busy() === 'password'"
              [disabled]="
                (hasPassword() && currentPassword().length === 0) || newPassword().length < 8
              "
            />
          </div>
        </form>

        <section
          class="sc-card flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between md:p-6 lg:col-span-2"
        >
          <div>
            <h2 class="text-ink-500 font-bold">Eliminar mi cuenta</h2>
            <p class="text-ink-300 text-sm">
              Se borran tus datos en este negocio y se cancelan tus citas próximas.
            </p>
          </div>
          <p-button
            label="Eliminar mi cuenta"
            severity="danger"
            [outlined]="true"
            (onClick)="deleting.set(true)"
          />
        </section>
      </div>

      <app-delete-account-dialog
        [(visible)]="deleting"
        description="Se borrarán tu nombre, teléfono y correo en este negocio, y se cancelarán tus citas próximas. Las citas que ya pasaron quedan en la agenda del negocio sin tus datos."
        confirmLabel="Eliminar mi cuenta"
        [requiresPassword]="hasPassword()"
        [request]="requestDeletion"
        (deleted)="onDeleted()"
      />
    }
  `,
})
export class MyProfilePage {
  readonly slug = input.required<string>();

  private readonly api = inject(MeService);
  private readonly auth = inject(AuthStore);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  /** El correo guardado y si ya se confirmó: lo que dice el servidor. */
  protected readonly savedEmail = signal<string | null>(null);
  protected readonly emailVerified = signal(true);
  /** Sin perfil cargado se supone que sí, como era antes del código. */
  protected readonly hasPassword = signal(true);
  protected readonly code = signal('');
  protected readonly verifying = signal(false);
  protected readonly verifyError = signal<ApiError | null>(null);
  protected readonly resending = signal(false);
  protected readonly resent = signal(false);
  protected readonly deleting = signal(false);
  protected readonly currentPassword = signal('');
  protected readonly newPassword = signal('');
  protected readonly busy = signal<'info' | 'password' | null>(null);
  protected readonly infoError = signal<ApiError | null>(null);
  protected readonly passwordError = signal<ApiError | null>(null);

  protected readonly fieldError = computed(() => {
    const error = this.infoError();
    return error ? fieldErrors(error) : {};
  });
  protected readonly infoErrorKey = computed(() => {
    const error = this.infoError();
    return error && error.code !== 'VALIDATION_FAILED' ? errorMessage(error) : null;
  });
  protected readonly passwordErrorKey = computed(() => {
    const error = this.passwordError();
    return error ? errorMessage(error) : null;
  });
  protected readonly verifyErrorKey = computed(() => {
    const error = this.verifyError();
    return error ? errorMessage(error) : null;
  });
  /** Sin cambios en los datos, su "Guardar" se apaga. */
  protected readonly infoChanges = trackChanges(() => this.infoPayload());

  constructor() {
    this.api.profile().subscribe({
      next: (profile) => {
        this.name.set(profile.name);
        this.phone.set(profile.phone);
        this.email.set(profile.email ?? '');
        this.savedEmail.set(profile.email);
        this.emailVerified.set(profile.emailVerified);
        this.hasPassword.set(profile.hasPassword);
        this.infoChanges.markSaved();
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  private infoPayload() {
    return {
      name: this.name().trim(),
      phone: this.phone().trim(),
      email: this.email().trim(),
    };
  }

  protected saveInfo(): void {
    this.busy.set('info');
    this.infoError.set(null);
    const payload = this.infoPayload();
    this.api.updateProfile(payload).subscribe({
      next: (profile) => {
        this.auth.patchUser({ name: profile.name, email: profile.email });
        this.infoChanges.markSaved(payload);
        // Un correo nuevo vuelve a quedar sin confirmar: el aviso aparece.
        this.savedEmail.set(profile.email);
        this.emailVerified.set(profile.emailVerified);
        this.resent.set(false);
        this.code.set('');
        this.busy.set(null);
        this.toast();
      },
      error: (error: ApiError) => {
        this.infoError.set(error);
        this.busy.set(null);
      },
    });
  }

  protected savePassword(): void {
    this.busy.set('password');
    this.passwordError.set(null);
    this.api
      .updateProfile({
        ...(this.hasPassword() ? { currentPassword: this.currentPassword() } : {}),
        newPassword: this.newPassword(),
      })
      .subscribe({
        next: () => {
          this.currentPassword.set('');
          this.newPassword.set('');
          this.hasPassword.set(true);
          this.auth.patchUser({ hasPassword: true });
          this.busy.set(null);
          this.toast();
        },
        error: (error: ApiError) => {
          this.passwordError.set(error);
          this.busy.set(null);
        },
      });
  }

  protected resendVerification(): void {
    this.resending.set(true);
    this.api.resendVerification().subscribe({
      next: () => {
        this.resending.set(false);
        this.resent.set(true);
      },
      error: () => this.resending.set(false),
    });
  }

  /** Sólo dígitos: al pegar llega a veces "123 456" o con texto alrededor. */
  protected onCodeChange(value: string): void {
    this.code.set((value ?? '').replace(/\D/g, '').slice(0, 6));
    this.verifyError.set(null);
  }

  /** El código del correo nuevo: lo confirma y ya le llegan los avisos. */
  protected verifyEmail(): void {
    if (this.code().length !== 6 || this.verifying()) return;

    this.verifying.set(true);
    this.verifyError.set(null);
    this.api.verifyEmail(this.code()).subscribe({
      next: (profile) => {
        this.verifying.set(false);
        this.code.set('');
        this.emailVerified.set(profile.emailVerified);
        this.messages.add({ severity: 'success', summary: 'Correo confirmado', life: 2500 });
      },
      error: (error: ApiError) => {
        this.verifying.set(false);
        this.code.set('');
        this.verifyError.set(error);
      },
    });
  }

  /** La llamada que hace el diálogo, con la contraseña si la hay. */
  protected readonly requestDeletion = (password?: string) => this.api.requestDeletion(password);

  /** Sin correo confirmado, la cuenta se borró en el momento. */
  protected onDeleted(): void {
    this.auth.clear();
    this.messages.add({ severity: 'success', summary: 'Tu cuenta se eliminó', life: 4000 });
    void this.router.navigate(['/n', this.slug()]);
  }

  private toast(): void {
    this.messages.add({ severity: 'success', summary: 'Datos guardados', life: 2500 });
  }
}
