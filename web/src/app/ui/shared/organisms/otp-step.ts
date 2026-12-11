import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { type ApiError } from '../../../common/api-error';
import { errorMessage } from '../../../common/labels';
import type { AuthSession } from '../../../core/domain/auth/auth.models';
import { AuthService } from '../../../data/auth/auth.service';

/** El API manda como mucho un código por minuto a la misma cuenta. */
const RESEND_COOLDOWN_SECONDS = 60;
const CODE_LENGTH = 6;
/** Lo que se ve el "¡Listo!" antes de entrar: lo justo para notarlo. */
export const OTP_SUCCESS_PAUSE_MS = 600;

/** Escribiendo, esperando al servidor, o con el código ya aceptado. */
type OtpPhase = 'idle' | 'verifying' | 'done';

/**
 * "Revisa tu correo" con el campo del código de 6 dígitos y el botón de
 * reenviarlo. Lo usan la entrada (del panel y del cliente), el alta del
 * negocio y el registro del cliente: todos terminan aquí.
 *
 * No entra solo al completar los dígitos: se pulsa "Ingresar". Mientras se
 * valida, el sobre late; al aceptarse se vuelve un check y, tras un
 * instante, emite la sesión. Guardarla y navegar es de la página.
 *
 * Con `slug` es el código de un cliente de ese negocio; sin él, el de una
 * cuenta del panel.
 */
@Component({
  selector: 'app-otp-step',
  imports: [FormsModule, ButtonModule, InputTextModule, MessageModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sc-enter flex flex-col items-center gap-4 text-center">
      <span
        class="flex h-14 w-14 items-center justify-center rounded-full text-2xl transition-colors duration-200"
        [class]="
          phase() === 'done'
            ? 'sc-pop bg-green-50 text-green-700'
            : phase() === 'verifying'
              ? 'bg-primary-50 text-primary-600 motion-safe:animate-pulse'
              : 'bg-primary-50 text-primary-600'
        "
      >
        <i class="pi" [class]="phase() === 'done' ? 'pi-check' : 'pi-envelope'"></i>
      </span>

      @if (phase() === 'done') {
        <div role="status">
          <h2 class="text-ink-500 text-xl font-bold tracking-tight">¡Listo!</h2>
          <p class="text-ink-300 mt-2 text-sm">Entrando…</p>
        </div>
      } @else {
        <div>
          <h2 class="text-ink-500 text-xl font-bold tracking-tight">Revisa tu correo</h2>
          <p class="text-ink-300 mt-2 text-sm">
            Te mandamos un código de 6 dígitos a
            <strong class="text-ink-500">{{ email() }}</strong
            >. Cópialo o escríbelo aquí y pulsa Ingresar.
          </p>
        </div>
      }

      <form class="flex w-full flex-col gap-3" (ngSubmit)="verify()">
        <label for="otp-code" class="sr-only">Código</label>
        <!-- Sin maxlength: cortaría lo pegado ("123 456") antes de limpiarlo. -->
        <input
          pInputText
          id="otp-code"
          name="code"
          class="w-full text-center font-mono text-2xl tracking-[0.4em] transition-opacity duration-200"
          [class.opacity-60]="busy()"
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          placeholder="••••••"
          [readonly]="busy()"
          [ngModel]="code()"
          (ngModelChange)="onCodeChange($event)"
        />
        <p class="text-ink-200 text-xs">
          Vale 10 minutos. Si no lo ves, busca en spam o promociones.
        </p>

        @if (sent()) {
          <p-message severity="success" text="Listo, te mandamos uno nuevo." />
        }
        @if (errorText(); as text) {
          <p-message severity="error" [text]="text" />
        }

        <p-button
          type="submit"
          [label]="submitText()"
          [icon]="phase() === 'done' ? 'pi pi-check' : ''"
          [loading]="phase() === 'verifying'"
          [disabled]="!canSubmit() && phase() === 'idle'"
          styleClass="w-full"
        />
        <p-button
          [label]="resendLabel()"
          [text]="true"
          [disabled]="cooldown() > 0 || sending() || busy()"
          [loading]="sending()"
          (onClick)="resend()"
          styleClass="w-full"
        />
      </form>
    </div>
  `,
})
export class OtpStep implements OnInit {
  readonly email = input.required<string>();
  readonly slug = input<string>();
  /** El código acaba de salir: se espera antes de reenviar. */
  readonly justSent = input(true);

  /** El código valió: la página guarda la sesión y navega. */
  readonly verified = output<AuthSession>();

  private readonly api = inject(AuthService);

  protected readonly code = signal('');
  protected readonly phase = signal<OtpPhase>('idle');
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly cooldown = signal(0);

  protected readonly busy = computed(() => this.phase() !== 'idle');
  protected readonly canSubmit = computed(() => this.code().length === CODE_LENGTH && !this.busy());
  protected readonly submitText = computed(() => {
    switch (this.phase()) {
      case 'verifying':
        return 'Entrando…';
      case 'done':
        return 'Listo';
      default:
        return 'Ingresar';
    }
  });
  protected readonly resendLabel = computed(() => {
    const seconds = this.cooldown();
    return seconds > 0 ? `Reenviar código (${seconds} s)` : 'Reenviar código';
  });
  protected readonly errorText = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });

  private timer: ReturnType<typeof setInterval> | null = null;
  private successTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopTimer();
      if (this.successTimer) clearTimeout(this.successTimer);
    });
  }

  ngOnInit(): void {
    if (this.justSent()) {
      this.startCooldown();
    }
  }

  /** Sólo dígitos: al pegar llega a veces "123 456" o con texto alrededor. */
  protected onCodeChange(value: string): void {
    this.code.set((value ?? '').replace(/\D/g, '').slice(0, CODE_LENGTH));
    this.error.set(null);
  }

  protected verify(): void {
    if (!this.canSubmit()) return;

    this.phase.set('verifying');
    this.error.set(null);

    this.api.verifyCode(this.email(), this.code(), this.slug()).subscribe({
      next: (session) => {
        this.phase.set('done');
        this.successTimer = setTimeout(() => this.verified.emit(session), OTP_SUCCESS_PAUSE_MS);
      },
      error: (error: ApiError) => {
        this.phase.set('idle');
        this.code.set('');
        this.error.set(error);
      },
    });
  }

  protected resend(): void {
    if (this.cooldown() > 0 || this.sending() || this.busy()) return;

    this.sending.set(true);
    this.sent.set(false);
    this.error.set(null);

    this.api.requestCode(this.email(), this.slug()).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
        this.code.set('');
        this.startCooldown();
      },
      error: (error: ApiError) => {
        this.sending.set(false);
        this.error.set(error);
      },
    });
  }

  private startCooldown(): void {
    this.stopTimer();
    this.cooldown.set(RESEND_COOLDOWN_SECONDS);
    this.timer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(Math.max(0, next));
      if (next <= 0) this.stopTimer();
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
