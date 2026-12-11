import { Injectable, computed, inject, signal } from '@angular/core';

import type { ApiError } from '../../common/api-error';
import type { PublicBusiness } from '../../core/domain/business/business.models';
import { verticalPreset } from '../../core/domain/business/vertical.presets';
import { PublicBusinessService } from './public-business.service';

/**
 * Negocio público cargado por slug, compartido por el shell y sus pantallas.
 * Cambiar de slug recarga; el mismo slug se sirve de caché.
 */
@Injectable({ providedIn: 'root' })
export class PublicBusinessStore {
  private readonly api = inject(PublicBusinessService);

  private readonly _slug = signal<string | null>(null);
  private readonly _business = signal<PublicBusiness | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<ApiError | null>(null);

  readonly slug = this._slug.asReadonly();
  readonly business = this._business.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly vertical = computed(() => {
    const business = this._business();

    return business ? verticalPreset(business.type) : null;
  });

  load(slug: string, force = false): void {
    if (!force && this._slug() === slug && (this._business() || this._loading())) {
      return;
    }

    this._slug.set(slug);
    this._business.set(null);
    this._error.set(null);
    this._loading.set(true);

    this.api.get(slug).subscribe({
      next: (business) => {
        this._business.set(business);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._error.set(error);
        this._loading.set(false);
      },
    });
  }

  /**
   * Vuelve a pedir el negocio sin vaciar lo que se ve: es el refresco de un
   * aviso en vivo. Si falla, se queda lo que había.
   */
  refresh(): void {
    const slug = this._slug();

    if (!slug || !this._business()) {
      return;
    }

    this.api.get(slug, true).subscribe({
      next: (business) => {
        if (this._slug() === slug) {
          this._business.set(business);
        }
      },
      error: () => undefined,
    });
  }
}
