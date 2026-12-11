import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

import type { BusinessType } from '../../api/auth.types';
import { BusinessContextService } from './business-context.service';
import { SessionService } from './session.service';

/**
 * Pinta la app con el color del giro que se está viendo.
 *
 * Los colores de marca son CSS variables con un bloque por giro (ver
 * theme/_verticals.scss); este servicio sólo decide cuál toca y lo apunta en
 * `<html data-vertical="…">`. Cada mundo de la app tiene su negocio:
 *
 *   /n/<slug>/*   el negocio de esa página, lo mire quien lo mire
 *   /admin/*      el de la cuenta que entró al panel
 *   lo demás      ninguno: la portada y el alta son de Smart Calendar, en azul
 *
 * Se arranca una vez desde AppComponent y se queda escuchando.
 */
@Injectable({ providedIn: 'root' })
export class VerticalThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly businessContext = inject(BusinessContextService);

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

    if (url.startsWith('/n/')) {
      return this.businessContext.type();
    }

    if (url.startsWith('/admin') && this.session.isBusiness()) {
      return this.session.business()?.type ?? null;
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
