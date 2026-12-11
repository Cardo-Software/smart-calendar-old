import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  IonIcon,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  type SegmentCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { moonOutline, phonePortraitOutline, sunnyOutline } from 'ionicons/icons';

import {
  ColorSchemeService,
  type ColorSchemePreference,
} from '../../core/services/color-scheme.service';

interface ColorSchemeOption {
  value: ColorSchemePreference;
  label: string;
  icon: string;
}

const OPTIONS: readonly ColorSchemeOption[] = [
  { value: 'light', label: 'Claro', icon: 'sunny-outline' },
  { value: 'dark', label: 'Oscuro', icon: 'moon-outline' },
  { value: 'system', label: 'Automático', icon: 'phone-portrait-outline' },
];

/**
 * Modo claro, oscuro o el del teléfono. Va en las dos pantallas de cuenta: el
 * perfil del cliente y la ficha del negocio.
 */
@Component({
  selector: 'app-color-scheme-picker',
  imports: [IonIcon, IonLabel, IonSegment, IonSegmentButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './color-scheme-picker.component.html',
  styleUrls: ['./color-scheme-picker.component.scss'],
})
export class ColorSchemePickerComponent {
  private readonly colorScheme = inject(ColorSchemeService);

  readonly options = OPTIONS;
  readonly preference = this.colorScheme.preference;

  constructor() {
    addIcons({ moonOutline, phonePortraitOutline, sunnyOutline });
  }

  choose(event: SegmentCustomEvent): void {
    const option = OPTIONS.find(({ value }) => value === event.detail.value);

    if (option) {
      this.colorScheme.choose(option.value);
    }
  }
}
