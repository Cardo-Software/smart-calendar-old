import { Injectable, effect, inject, signal, untracked } from '@angular/core';

import type { TableZone } from '../../core/domain/resources/table-zones.models';
import { AuthStore } from '../auth/auth.store';
import { TableZonesService } from './table-zones.service';

/**
 * Las zonas del restaurante, compartidas entre el selector de la mesa y la
 * tarjeta de Mi negocio: una zona creada en un sitio aparece en el otro.
 * Como el catálogo, se vacía si la sesión cambia de negocio.
 */
@Injectable({ providedIn: 'root' })
export class TableZonesStore {
  private readonly api = inject(TableZonesService);
  private readonly auth = inject(AuthStore);

  private readonly _zones = signal<TableZone[] | null>(null);
  private readonly _loading = signal(false);
  private ownerBusinessId: string | null = null;

  readonly zones = this._zones.asReadonly();
  readonly loading = this._loading.asReadonly();

  constructor() {
    effect(() => {
      const businessId = this.auth.business()?.id ?? null;

      untracked(() => {
        if (this.ownerBusinessId !== null && this.ownerBusinessId !== businessId) {
          this.ownerBusinessId = null;
          this._zones.set(null);
        }
      });
    });
  }

  ensureLoaded(): void {
    if (this._zones() === null && !this._loading()) {
      this.reload();
    }
  }

  /** Tras cambiar mesas: cuántas tiene cada zona. */
  reload(): void {
    this._loading.set(true);
    this.ownerBusinessId = this.auth.business()?.id ?? null;

    this.api.list().subscribe({
      next: (zones) => {
        this._zones.set(zones);
        this._loading.set(false);
      },
      error: () => this._loading.set(false),
    });
  }

  /** Una zona recién creada o cambiada, en su sitio por nombre. */
  put(zone: TableZone): void {
    this._zones.update((zones) =>
      [...(zones ?? []).filter((item) => item.id !== zone.id), zone].sort((a, b) =>
        a.name.localeCompare(b.name, 'es'),
      ),
    );
  }

  drop(zoneId: string): void {
    this._zones.update((zones) => (zones ?? []).filter((zone) => zone.id !== zoneId));
  }
}
