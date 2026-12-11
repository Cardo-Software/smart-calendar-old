import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';

import { fieldErrors, type ApiError } from '../../../common/api-error';
import { errorMessage } from '../../../common/labels';
import { revealErrors } from '../../../common/validation';
import type { AuthSession } from '../../../core/domain/auth/auth.models';
import { BUSINESS_TYPES, type BusinessType } from '../../../core/domain/business/business.models';
import { verticalPreset } from '../../../core/domain/business/vertical.presets';
import { AuthService } from '../../../data/auth/auth.service';
import { AuthStore } from '../../../data/auth/auth.store';
import {
  clearSignupDraft,
  readSignupDraft,
  saveSignupDraft,
} from '../../../data/auth/signup-draft-storage';
import { BrandLogo } from '../../shared/atoms';
import { OtpStep } from '../../shared/organisms';
import { guessTimezone, timezoneOptions } from '../../../core/domain/business/timezones';

/** Slug sugerido en el navegador: la API lo desambigua si ya existe. */
function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

type SignupStep = 1 | 2 | 3;

/**
 * Onboarding en tres pasos: giro → datos del negocio → cuenta del dueño.
 * Se recorre hacia atrás y hacia adelante sin perder nada: el paso va en la
 * URL (`?paso=2`), así que también sirven las flechas del navegador, y lo
 * escrito se guarda en la pestaña por si se recarga.
 * Al terminar no hay sesión todavía: llega un código al correo del dueño y
 * al escribirlo entra al panel con la lista de pendientes
 * (recursos, servicios, horario).
 */
@Component({
  selector: 'app-signup-business',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MessageModule,
    SelectModule,
    BrandLogo,
    OtpStep,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './signup-business.html',
})
export class SignupBusinessPage {
  /** `?paso=` de la URL; manda sobre el paso visible. */
  readonly paso = input<string | undefined>();

  private readonly api = inject(AuthService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly verticals = BUSINESS_TYPES.map((type) => verticalPreset(type));
  protected readonly stepLabels: Record<number, string> = { 1: 'Giro', 2: 'Negocio', 3: 'Cuenta' };
  protected readonly typeHints: Record<BusinessType, string> = {
    BARBERSHOP: 'Barberos, cortes y barba, fotos antes/después.',
    SALON: 'Estilistas, color, uñas, tratamientos.',
    SPA: 'Terapeutas, masajes, cabinas.',
    CLINIC: 'Consultas por profesional y duración.',
    RESTAURANT: 'Mesas con capacidad y reservas por comensales.',
    OTHER: 'Cualquier servicio que se reserve por hora.',
  };
  protected readonly timezones = timezoneOptions();

  protected readonly steps: SignupStep[] = [1, 2, 3];
  protected readonly step = signal<SignupStep>(1);
  /** Correo al que salió el código: con él, la pantalla pasa a pedirlo. */
  protected readonly sentTo = signal<string | null>(null);
  protected readonly businessType = signal<BusinessType | null>(null);
  protected readonly businessName = signal('');
  protected readonly slug = signal('');
  protected readonly slugTouched = signal(false);
  protected readonly timezone = signal(guessTimezone());
  protected readonly address = signal('');
  protected readonly phone = signal('');
  protected readonly ownerName = signal('');
  protected readonly email = signal('');

  protected readonly submitting = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly suggestedSlug = computed(() =>
    this.slugTouched() ? this.slug() : slugify(this.businessName()),
  );

  protected readonly fieldError = computed(() => {
    const error = this.error();

    return error ? fieldErrors(error) : {};
  });

  protected readonly errorKey = computed(() => {
    const error = this.error();

    return error && error.code !== 'VALIDATION_FAILED' ? errorMessage(error) : null;
  });

  protected readonly canContinueStep2 = computed(() => this.businessName().trim().length >= 2);

  constructor() {
    this.restoreDraft();

    // El paso sale de la URL: así las flechas del navegador lo mueven. Uno al
    // que todavía no se puede llegar (un enlace a `?paso=3` sin giro) se
    // corrige al último alcanzable.
    effect(() => {
      const wanted = Number(this.paso() ?? 1);

      untracked(() => {
        const step = this.reachableUpTo(wanted);

        this.step.set(step);
        if (step !== wanted && this.paso() !== undefined) {
          this.goTo(step, true);
        }
      });
    });

    // Cada cambio se guarda: recargar o volver más tarde no borra nada.
    effect(() => {
      if (this.sentTo()) {
        return;
      }

      saveSignupDraft({
        businessType: this.businessType(),
        businessName: this.businessName(),
        slug: this.slug(),
        slugTouched: this.slugTouched(),
        timezone: this.timezone(),
        address: this.address(),
        phone: this.phone(),
        ownerName: this.ownerName(),
        email: this.email(),
      });
    });
  }

  /** ¿Se puede ir a ese paso con lo que ya está contestado? */
  protected canReach(step: SignupStep): boolean {
    if (step === 1) return true;
    if (!this.businessType()) return false;

    return step === 2 || this.canContinueStep2();
  }

  /**
   * Cambia de paso dejando huella en el historial, como cualquier página: la
   * flecha atrás del navegador vuelve al paso anterior, no fuera del alta.
   */
  protected goTo(step: SignupStep, replaceUrl = false): void {
    if (!this.canReach(step)) {
      return;
    }

    void this.router.navigate([], {
      queryParams: { paso: step === 1 ? null : step },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  private reachableUpTo(wanted: number): SignupStep {
    const target = (wanted >= 1 && wanted <= 3 ? wanted : 1) as SignupStep;

    for (let step = target; step > 1; step--) {
      if (this.canReach(step as SignupStep)) return step as SignupStep;
    }

    return 1;
  }

  private restoreDraft(): void {
    const draft = readSignupDraft();

    if (!draft) {
      return;
    }

    if (draft.businessType && BUSINESS_TYPES.includes(draft.businessType)) {
      this.businessType.set(draft.businessType);
    }
    this.businessName.set(draft.businessName ?? '');
    this.slug.set(draft.slug ?? '');
    this.slugTouched.set(draft.slugTouched ?? false);
    if (draft.timezone) this.timezone.set(draft.timezone);
    this.address.set(draft.address ?? '');
    this.phone.set(draft.phone ?? '');
    this.ownerName.set(draft.ownerName ?? '');
    this.email.set(draft.email ?? '');
  }

  /** Elegir sólo marca: se sigue con "Continuar", como en la reserva. */
  protected pickType(type: BusinessType): void {
    this.businessType.set(type);
  }

  protected onSlugInput(value: string): void {
    this.slugTouched.set(true);
    this.slug.set(slugify(value));
  }

  protected submit(form: NgForm): void {
    const type = this.businessType();

    if (!type) {
      this.goTo(1);
      return;
    }

    if (this.submitting() || !revealErrors(form)) {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    this.api
      .signupBusiness({
        businessName: this.businessName().trim(),
        businessType: type,
        slug: this.suggestedSlug() || undefined,
        timezone: this.timezone(),
        address: this.address().trim() || null,
        phone: this.phone().trim() || null,
        ownerName: this.ownerName().trim(),
        email: this.email().trim(),
      })
      .subscribe({
        next: (result) => {
          this.submitting.set(false);
          this.sentTo.set(result.email);
          clearSignupDraft();
        },
        error: (error: ApiError) => {
          this.error.set(error);
          this.submitting.set(false);
          // Un slug ocupado se corrige en el paso 2.
          if (error.code === 'BUSINESS_SLUG_TAKEN') {
            this.goTo(2);
          }
        },
      });
  }

  /** El código abrió la sesión: al panel, con la bienvenida del alta. */
  protected onVerified(session: AuthSession): void {
    this.auth.setSession(session);
    void this.router.navigateByUrl('/admin/inicio?bienvenida=1');
  }
}
