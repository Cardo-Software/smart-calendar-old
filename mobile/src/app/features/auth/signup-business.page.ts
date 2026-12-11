import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonInput,
  IonNote,
  IonRouterOutlet,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  NavController,
  Platform,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  briefcaseOutline,
  checkmarkCircle,
  cutOutline,
  ellipseOutline,
  leafOutline,
  medkitOutline,
  restaurantOutline,
  sparklesOutline,
  storefrontOutline,
} from 'ionicons/icons';

import { apiErrorMessage, isApiError } from '../../api/api-error.types';
import type { BusinessType } from '../../api/auth.types';
import { SessionService } from '../../core/services/session.service';
import {
  BUSINESS_VERTICALS,
  type BusinessVertical,
} from '../../shared/utils/business-verticals';
import { publicBusinessUrl } from '../../shared/utils/public-url';
import { slugify } from './business-slug';
import { OtpStepComponent } from './components/otp-step.component';
import { guessTimezone, timezoneOptions } from './timezones';

type SignupStep = 1 | 2 | 3;

const STEP_LABELS: Record<SignupStep, string> = {
  1: 'Giro',
  2: 'Negocio',
  3: 'Cuenta',
};

/** El mismo que exige el backend: de 8 a 15 dígitos, con + opcional. */
const PHONE_PATTERN = /^\+?[0-9]{8,15}$/;

/** El del backend: minúsculas, números y guiones, sin guion en las puntas. */
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])?$/;

/**
 * Alta de un negocio en tres pasos, como en la web: giro → datos del negocio
 * → cuenta del dueño.
 *
 * En el segundo paso nace la dirección pública, `/n/<slug>`: el enlace que el
 * dueño compartirá y por el que sus clientes reservan. Al terminar le llega
 * un código al correo; con él se abre la sesión y el panel lo recibe con ese
 * enlace a mano y la lista de lo que le falta para recibir la primera
 * reserva. La contraseña no se pide: si la quiere, se la pone en Mi negocio.
 */
@Component({
  selector: 'app-signup-business',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonButton,
    IonContent,
    IonIcon,
    IonInput,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    OtpStepComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './signup-business.page.html',
  styleUrls: ['./signup-business.page.scss'],
})
export class SignupBusinessPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly nav = inject(NavController);
  private readonly outlet = inject(IonRouterOutlet, { optional: true });
  private readonly platform = inject(Platform);

  /** La atrás de Android, mientras esta pantalla está a la vista. */
  private hardwareBack: { unsubscribe(): void } | null = null;

  readonly verticals = BUSINESS_VERTICALS;
  readonly timezones = timezoneOptions();
  readonly steps: SignupStep[] = [1, 2, 3];
  readonly stepLabels = STEP_LABELS;

  readonly step = signal<SignupStep>(1);
  /** Correo al que salió el código: con él, la pantalla pasa a pedirlo. */
  readonly sentTo = signal<string | null>(null);
  readonly businessType = signal<BusinessType | null>(null);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** El backend dijo que la dirección está ocupada: se avisa junto al campo. */
  readonly isSlugTaken = signal(false);

  /** Mientras no la toque, la dirección se deriva del nombre. */
  private readonly slugTouched = signal(false);

  readonly businessForm = new FormGroup({
    businessName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(SLUG_PATTERN)],
    }),
    timezone: new FormControl(guessTimezone(), { nonNullable: true }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(PHONE_PATTERN)],
    }),
    address: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(255)],
    }),
  });

  readonly accountForm = new FormGroup({
    ownerName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });

  private readonly slugValue = toSignal(
    this.businessForm.controls.slug.valueChanges,
    { initialValue: '' },
  );

  /** El enlace que va a nacer, tal y como lo compartirá: se ve mientras se escribe. */
  readonly publicUrlPreview = computed(() =>
    publicBusinessUrl(this.slugValue() || 'tu-negocio'),
  );

  readonly selectedVertical = computed(
    () =>
      this.verticals.find((vertical) => vertical.type === this.businessType()) ??
      null,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.ionViewWillLeave());

    addIcons({
      arrowBackOutline,
      briefcaseOutline,
      checkmarkCircle,
      cutOutline,
      ellipseOutline,
      leafOutline,
      medkitOutline,
      restaurantOutline,
      sparklesOutline,
      storefrontOutline,
    });

    this.businessForm.controls.businessName.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((name) => {
        if (!this.slugTouched()) {
          this.businessForm.controls.slug.setValue(slugify(name));
        }
      });
  }

  /** Elegir sólo marca: se sigue con "Continuar", como en la reserva. */
  pickType(vertical: BusinessVertical): void {
    this.businessType.set(vertical.type);
  }

  continueFromType(): void {
    if (this.businessType()) {
      this.step.set(2);
    }
  }

  /** ¿Se puede ir a ese paso con lo que ya está contestado? */
  canReach(step: SignupStep): boolean {
    if (step === 1) {
      return true;
    }

    if (!this.businessType()) {
      return false;
    }

    return step === 2 || this.businessForm.valid;
  }

  /**
   * Los números de arriba: se salta a un paso ya alcanzable, hacia atrás o
   * hacia adelante, con todo lo escrito tal cual.
   */
  goTo(step: SignupStep): void {
    if (this.canReach(step)) {
      this.errorMessage.set(null);
      this.step.set(step);
    }
  }

  /**
   * La atrás de Android retrocede un paso en vez de salir del alta y perder
   * lo escrito. En el primer paso deja que Ionic salga como siempre. Se
   * engancha al entrar y se suelta al irse: con la pantalla tapada por otra,
   * la atrás es de esa otra.
   */
  ionViewDidEnter(): void {
    this.hardwareBack?.unsubscribe();
    this.hardwareBack = this.platform.backButton.subscribeWithPriority(
      10,
      (processNextHandler) => {
        if (this.step() > 1 && !this.sentTo()) {
          this.back();
        } else {
          processNextHandler();
        }
      },
    );
  }

  ionViewWillLeave(): void {
    this.hardwareBack?.unsubscribe();
    this.hardwareBack = null;
  }

  /** Lo que se escribe en la dirección se normaliza al vuelo y ya no se pisa. */
  onSlugInput(value: string | null | undefined): void {
    this.slugTouched.set(true);
    this.isSlugTaken.set(false);

    const slug = slugify(value ?? '');

    if (slug !== value) {
      this.businessForm.controls.slug.setValue(slug);
    }
  }

  continueToAccount(): void {
    if (this.businessForm.invalid) {
      this.businessForm.markAllAsTouched();
      return;
    }

    this.step.set(3);
  }

  back(): void {
    this.errorMessage.set(null);
    this.step.update((step) => (step > 1 ? ((step - 1) as SignupStep) : step));
  }

  /**
   * Desde el primer paso se sale del alta a la pantalla de la que se vino: la
   * portada o el login. Si se entró directo por el enlace no hay a dónde
   * volver dentro de la app, y se cae en la portada. Con `NavController` para
   * que la animación vaya hacia atrás.
   */
  leave(): void {
    if (this.outlet?.canGoBack()) {
      void this.nav.back();
      return;
    }

    void this.nav.navigateBack('/');
  }

  /**
   * El "siguiente" del teclado anuncia otro campo: hay que llevar el foco ahí,
   * porque el input nativo vive en el shadow DOM y el salto no ocurre solo.
   */
  focusNext(next: IonInput, event: Event): void {
    event.preventDefault();
    void next.setFocus();
  }

  submit(): void {
    const businessType = this.businessType();

    if (!businessType) {
      this.step.set(1);
      return;
    }

    if (this.accountForm.invalid || this.isSubmitting()) {
      this.accountForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const business = this.businessForm.getRawValue();
    const account = this.accountForm.getRawValue();

    this.session
      .signupBusiness({
        businessName: business.businessName.trim(),
        businessType,
        slug: business.slug || undefined,
        timezone: business.timezone,
        address: business.address.trim() || null,
        phone: business.phone.replace(/\s+/g, '') || null,
        ownerName: account.ownerName.trim(),
        email: account.email.trim(),
      })
      .subscribe({
        // Sin sesión todavía: el dueño entra con el código del correo.
        next: ({ email }) => {
          this.isSubmitting.set(false);
          this.sentTo.set(email);
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);

          // Una dirección ocupada se corrige donde se escribió, en el paso 2.
          if (isApiError(error) && error.code === 'BUSINESS_SLUG_TAKEN') {
            this.isSlugTaken.set(true);
            this.step.set(2);
            return;
          }

          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /** El código abrió la sesión: al panel, con la bienvenida del alta. */
  onVerified(): void {
    void this.router.navigate(['/admin/inicio'], {
      queryParams: { bienvenida: 1 },
      replaceUrl: true,
    });
  }

  /** De vuelta a la cuenta desde el código, por si el correo estaba mal. */
  backToAccount(): void {
    this.sentTo.set(null);
  }
}
