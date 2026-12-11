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
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  IonButton,
  IonIcon,
  IonInput,
  IonNote,
  IonSpinner,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkOutline, mailOutline } from 'ionicons/icons';

import { apiErrorMessage } from '../../../api/api-error.types';
import type { AuthenticatedProfile } from '../../../api/auth.types';
import { SessionService } from '../../../core/services/session.service';

/** El backend manda como mucho un código por minuto a la misma cuenta. */
const RESEND_COOLDOWN_SECONDS = 60;
export const OTP_LENGTH = 6;
/** Lo que se ve el "¡Listo!" antes de entrar: lo justo para notarlo. */
export const OTP_SUCCESS_PAUSE_MS = 600;

/** Escribiendo, esperando al servidor, o con el código ya aceptado. */
type OtpPhase = 'idle' | 'verifying' | 'done';

/**
 * "Revisa tu correo" con el campo del código de 6 dígitos y el botón de
 * reenviarlo. Lo enseñan la entrada (del panel y del cliente), el alta del
 * negocio y el registro del cliente: todos terminan aquí, y el código abre
 * la sesión.
 *
 * No entra solo al completar los dígitos: la persona pulsa "Ingresar".
 * Mientras se valida, el sobre late; al aceptarse se vuelve un check y, tras
 * un instante, se avisa con `verified`.
 *
 * Con `slug` es el código de un cliente de ese negocio; sin él, el de una
 * cuenta del panel.
 */
@Component({
  selector: 'app-otp-step',
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonIcon,
    IonInput,
    IonNote,
    IonSpinner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './otp-step.component.html',
  styleUrls: ['./otp-step.component.scss'],
})
export class OtpStepComponent implements OnInit {
  readonly email = input.required<string>();
  readonly slug = input<string>();
  /** El código acaba de salir: se espera antes de reenviar. */
  readonly justSent = input(true);

  /** El código valió: la sesión ya está abierta y guardada. */
  readonly verified = output<AuthenticatedProfile>();

  private readonly session = inject(SessionService);

  readonly code = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(new RegExp(`^\\d{${OTP_LENGTH}}$`)),
    ],
  });

  /**
   * El `<form>` necesita su `[formGroup]`: sin una directiva de formulario
   * Angular no atrapa el envío, el navegador lo manda a la antigua y recarga
   * la página, y se volvía a pedir el correo.
   */
  readonly form = new FormGroup({ code: this.code });

  readonly phase = signal<OtpPhase>('idle');
  readonly isSending = signal(false);
  readonly isResent = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly cooldown = signal(0);
  /** Cuántos dígitos lleva: el botón se enciende con los seis. */
  readonly digits = signal(0);

  readonly isBusy = computed(() => this.phase() !== 'idle');
  readonly canSubmit = computed(
    () => this.digits() === OTP_LENGTH && !this.isBusy(),
  );

  readonly resendLabel = computed(() => {
    const seconds = this.cooldown();
    return seconds > 0 ? `Reenviar código (${seconds} s)` : 'Reenviar código';
  });

  private timer: ReturnType<typeof setInterval> | null = null;
  private successTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    addIcons({ checkmarkOutline, mailOutline });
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

  /**
   * Se queda sólo con los dígitos: al pegar llega a veces "123 456" o el
   * código con texto alrededor. Por eso el campo no lleva `maxlength`, que
   * cortaría lo pegado antes de limpiarlo.
   */
  onCodeInput(event: Event): void {
    const raw = String(
      (event as CustomEvent<{ value?: string | null }>).detail?.value ?? '',
    );
    const digits = raw.replace(/\D/g, '').slice(0, OTP_LENGTH);

    if (digits !== raw) {
      this.code.setValue(digits);
    }

    this.digits.set(digits.length);
    this.errorMessage.set(null);
  }

  verify(): void {
    if (this.code.invalid || this.isBusy()) {
      this.code.markAsTouched();
      return;
    }

    this.phase.set('verifying');
    this.errorMessage.set(null);

    this.session
      .verifyCode(this.email(), this.code.value, this.slug())
      .subscribe({
        next: (user) => {
          this.phase.set('done');
          this.successTimer = setTimeout(
            () => this.verified.emit(user),
            OTP_SUCCESS_PAUSE_MS,
          );
        },
        error: (error: unknown) => {
          this.phase.set('idle');
          this.code.setValue('');
          this.digits.set(0);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  resend(): void {
    if (this.cooldown() > 0 || this.isSending() || this.isBusy()) return;

    this.isSending.set(true);
    this.isResent.set(false);
    this.errorMessage.set(null);

    this.session.requestCode(this.email(), this.slug()).subscribe({
      next: () => {
        this.isSending.set(false);
        this.isResent.set(true);
        this.code.setValue('');
        this.digits.set(0);
        this.startCooldown();
      },
      error: (error: unknown) => {
        this.isSending.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private startCooldown(): void {
    this.stopTimer();
    this.cooldown.set(RESEND_COOLDOWN_SECONDS);
    this.timer = setInterval(() => {
      const next = Math.max(0, this.cooldown() - 1);
      this.cooldown.set(next);
      if (next === 0) this.stopTimer();
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
