import { Injectable, computed, inject, signal } from '@angular/core';

import type { BusinessType } from '../../api/auth.types';
import { businessVertical } from '../../shared/utils/business-verticals';
import { SessionService } from './session.service';

/**
 * Donde el panel enseña al dueño su negocio tal como lo ve un cliente: las
 * mismas pantallas que `/n/<slug>`, pero sin salir del panel.
 */
export const CLIENT_PREVIEW_URL = '/admin/vista-cliente';

/**
 * El negocio público en el que está el visitante: el `:slug` de `/n/:slug`.
 *
 * La app ya no es de un solo local. Como en la web, quien da de alta un
 * negocio recibe un enlace propio, y todo lo que ve un cliente —escaparate,
 * reservar, sus citas— cuelga de él. El guard de esa rama lo apunta aquí al
 * entrar, y las pantallas del cliente lo leen para saber a qué negocio
 * preguntar y a dónde navegar sin repetir el slug en cada una.
 *
 * Esas mismas pantallas se ven también desde el panel, en la vista de
 * cliente. Ahí cuelgan de `CLIENT_PREVIEW_URL` y no de `/n/<slug>`, así que
 * navegar entre ellas no saca al dueño del panel.
 */
@Injectable({ providedIn: 'root' })
export class BusinessContextService {
  private readonly session = inject(SessionService);

  private readonly slugSignal = signal('');

  /** El giro de este negocio, en cuanto una pantalla trae su escaparate. */
  private readonly typeSignal = signal<BusinessType | null>(null);

  private readonly previewSignal = signal(false);

  private readonly previewSignedInSignal = signal(false);

  readonly slug = this.slugSignal.asReadonly();

  /**
   * El dueño está mirando su negocio desde el panel, como lo vería un
   * cliente. Lo que un cliente guardaría —una cita, una cuenta— aquí no se
   * hace.
   */
  readonly isPreview = this.previewSignal.asReadonly();

  /**
   * Hay un cliente con sesión, y es de ESTE negocio. Un cliente de otro local
   * aquí es un visitante más: su cuenta no vale para reservar en este.
   *
   * En la vista de cliente no cuenta la sesión de verdad, que es la del
   * dueño: lo es el cliente de ejemplo en cuanto "entra".
   */
  readonly isClientHere = computed(() =>
    this.previewSignal()
      ? this.previewSignedInSignal()
      : !this.session.isBusiness() &&
        this.session.isAuthenticated() &&
        this.session.business()?.slug === this.slugSignal(),
  );

  /**
   * El giro de este negocio, o `null` mientras no se sepa. Lo dice el
   * escaparate en cuanto alguna pantalla lo carga; antes, si quien mira es su
   * cliente, lo sabe ya su sesión. No se pide aparte: cada pantalla del
   * negocio trae el escaparate de todos modos.
   */
  readonly type = computed<BusinessType | null>(
    () =>
      this.typeSignal() ??
      (this.isClientHere() ? (this.session.business()?.type ?? null) : null),
  );

  /**
   * Cómo habla y cómo se ve este negocio: el nombre de quien atiende
   * —"Estilistas", "Mesas"…—, que no siempre son barberos, y su icono.
   */
  readonly vertical = computed(() => businessVertical(this.type() ?? undefined));

  /** Entra en la página pública de `slug`, la de `/n/<slug>`. */
  enter(slug: string): void {
    this.switchTo(slug);
    this.previewSignal.set(false);
  }

  /**
   * Entra en la vista de cliente del panel, con el negocio de la cuenta. Se
   * empieza como la ve cualquiera que abre el enlace: sin sesión.
   */
  enterPreview(slug: string): void {
    this.switchTo(slug);
    this.previewSignal.set(true);
    this.previewSignedInSignal.set(false);
  }

  /** En la vista de cliente, entra o sale el cliente de ejemplo. */
  setPreviewSignedIn(signedIn: boolean): void {
    this.previewSignedInSignal.set(signedIn);
  }

  /** Apunta el giro del escaparate que acaba de llegar, si es de este negocio. */
  remember(business: { slug: string; type: BusinessType }): void {
    if (business.slug === this.slugSignal()) {
      this.typeSignal.set(business.type);
    }
  }

  /**
   * `/n/<slug>/<...segments>`: la ruta de una pantalla de este negocio. En la
   * vista de cliente, la misma pantalla dentro del panel.
   */
  url(...segments: string[]): string {
    const base = this.previewSignal()
      ? [CLIENT_PREVIEW_URL]
      : ['/n', this.slugSignal()];

    return [...base, ...segments].join('/');
  }

  private switchTo(slug: string): void {
    if (slug !== this.slugSignal()) {
      this.typeSignal.set(null);
    }

    this.slugSignal.set(slug);
  }
}
