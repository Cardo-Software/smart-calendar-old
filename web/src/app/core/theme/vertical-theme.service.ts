import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthStore } from '../../data/auth/auth.store';
import { PublicBusinessStore } from '../../data/public/public-business.store';
import type { BusinessType } from '../domain/business/business.models';

/** `/n/<slug>/…` → `<slug>`; cualquier otra ruta → null. */
function publicSlugOf(url: string): string | null {
  const match = /^\/n\/([^/?#]+)/.exec(url);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Pinta la web con el color del giro que se está viendo, como la app del
 * teléfono.
 *
 * Los colores son CSS variables con un bloque por giro (ver styles.css); este
 * servicio sólo decide cuál toca y lo apunta en `<html data-vertical="…">`.
 * Cada mundo de la web tiene su negocio:
 *
 *   /n/<slug>/*   el negocio de esa página, lo mire quien lo mire
 *   /admin/*      el de la cuenta que entró al panel
 *   lo demás      ninguno: la portada y el alta son de Smart Calendar, en azul
 *
 * Se arranca una vez desde App y se queda escuchando.
 */
@Injectable({ providedIn: 'root' })
export class VerticalThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);
  private readonly publicBusiness = inject(PublicBusinessStore);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** El giro con el que se pinta la pantalla actual; `null` es el azul. */
  readonly type = computed<BusinessType | null>(() => {
    const url = this.url();
    const slug = publicSlugOf(url);

    if (slug) {
      // Mientras carga otro negocio, el anterior no presta su color.
      const business = this.publicBusiness.business();
      return this.publicBusiness.slug() === slug ? (business?.type ?? null) : null;
    }

    if (url.startsWith('/admin') && this.auth.isStaff()) {
      return this.auth.business()?.type ?? null;
    }

    return null;
  });

  constructor() {
    effect(() => {
      const root = this.document.documentElement;
      const type = this.type();

      if (type) {
        root.dataset['vertical'] = type;
      } else {
        delete root.dataset['vertical'];
      }
    });
  }
}
