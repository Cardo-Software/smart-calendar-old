import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { forkJoin } from 'rxjs';

import type { ApiError } from '../../common/api-error';
import { toPublicCatalog } from '../../core/domain/business/catalog';
import type { Resource } from '../../core/domain/resources/resources.models';
import type { Service } from '../../core/domain/services/services.models';
import { AuthStore } from '../auth/auth.store';
import { ResourcesService } from '../resources/resources.service';
import { ServicesService } from '../services/services.service';

/**
 * Catálogo del negocio (recursos + servicios) cacheado para el panel.
 * `items === null` ⇒ nunca cargado; `ensureLoaded` deduplica en vuelo;
 * `invalidate` recarga tras un CRUD.
 *
 * La caché pertenece a un negocio: recuerda para cuál se cargó y se vacía
 * en cuanto la sesión cambia de negocio (cerrar sesión y entrar con otra
 * cuenta en la misma pestaña), para no mostrar recursos de otro tenant.
 */
@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private readonly auth = inject(AuthStore);
  private readonly resourcesApi = inject(ResourcesService);
  private readonly servicesApi = inject(ServicesService);

  private readonly _resources = signal<Resource[] | null>(null);
  private readonly _services = signal<Service[] | null>(null);
  private readonly _loading = signal(false);
  private readonly _failed = signal<ApiError | null>(null);
  /** Negocio al que pertenece lo cacheado; `null` = nada cargado. */
  private readonly _ownerBusinessId = signal<string | null>(null);

  readonly resources = this._resources.asReadonly();
  readonly services = this._services.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly failed = this._failed.asReadonly();

  readonly loaded = computed(() => this._resources() !== null && this._services() !== null);

  readonly publicCatalog = computed(() =>
    toPublicCatalog(this._resources() ?? [], this._services() ?? []),
  );

  constructor() {
    effect(() => {
      const businessId = this.auth.business()?.id ?? null;

      untracked(() => {
        if (this._ownerBusinessId() !== null && this._ownerBusinessId() !== businessId) {
          this.reset();
        }
      });
    });
  }

  ensureLoaded(): void {
    if (this.loaded() || this._loading()) {
      return;
    }

    this.reload();
  }

  invalidate(): void {
    this.reload();
  }

  /** Vacía la caché; el siguiente `ensureLoaded` vuelve a pedir al servidor. */
  reset(): void {
    this._resources.set(null);
    this._services.set(null);
    this._failed.set(null);
    this._loading.set(false);
    this._ownerBusinessId.set(null);
  }

  private reload(): void {
    const businessId = this.auth.business()?.id ?? null;

    this._loading.set(true);
    this._failed.set(null);

    forkJoin({ resources: this.resourcesApi.list(), services: this.servicesApi.list() }).subscribe({
      next: ({ resources, services }) => {
        // Si la sesión cambió mientras la petición volaba, la respuesta ya no es de este negocio.
        if ((this.auth.business()?.id ?? null) !== businessId) {
          return;
        }

        this._resources.set(resources);
        this._services.set(services);
        this._ownerBusinessId.set(businessId);
        this._loading.set(false);
      },
      error: (error: ApiError) => {
        this._failed.set(error);
        this._loading.set(false);
      },
    });
  }
}
