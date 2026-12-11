import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

import { StorageService } from './storage.service';

/** Lo que eligió la persona: un modo fijo o el que tenga el teléfono. */
export type ColorSchemePreference = 'light' | 'dark' | 'system';

const PREFERENCE_KEY = 'sc.colorScheme';

const PREFERENCES: readonly ColorSchemePreference[] = ['light', 'dark', 'system'];

/**
 * La clase con la que Ionic enciende su paleta oscura
 * (palettes/dark.class.css). El tema de la app cuelga de la misma: ver
 * theme/_schemes.scss.
 */
const DARK_CLASS = 'ion-palette-dark';

/**
 * Modo claro u oscuro.
 *
 * Mientras nadie elija, sigue al teléfono y cambia con él en caliente. Si la
 * persona elige uno, se queda con ese y se recuerda entre arranques. Como el
 * color del giro, todo el tema son CSS variables: este servicio sólo pone o
 * quita la clase en <html>.
 *
 * Se arranca una vez desde AppComponent y se queda escuchando.
 */
@Injectable({ providedIn: 'root' })
export class ColorSchemeService {
  private readonly document = inject(DOCUMENT);
  private readonly storage = inject(StorageService);

  private readonly systemQuery =
    this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)') ??
    null;
  private readonly systemIsDark = signal(this.systemQuery?.matches ?? false);

  readonly preference = signal<ColorSchemePreference>(this.storedPreference());

  readonly isDark = computed(() => {
    const preference = this.preference();

    return preference === 'system' ? this.systemIsDark() : preference === 'dark';
  });

  constructor() {
    this.systemQuery?.addEventListener('change', (event) =>
      this.systemIsDark.set(event.matches),
    );

    effect(() => {
      this.document.documentElement.classList.toggle(DARK_CLASS, this.isDark());
    });
  }

  choose(preference: ColorSchemePreference): void {
    this.preference.set(preference);
    this.storage.set(PREFERENCE_KEY, preference);
  }

  private storedPreference(): ColorSchemePreference {
    const stored = this.storage.get(PREFERENCE_KEY);

    return PREFERENCES.find((preference) => preference === stored) ?? 'system';
  }
}
