import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { fileToCompressedDataUrl } from '../../../common/image-upload';

/**
 * Selector de imagen que devuelve un data URL JPEG ya comprimido. Muestra la
 * imagen actual y permite quitarla.
 */
@Component({
  selector: 'app-image-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center gap-4">
      <div
        class="bg-canvas border-line flex shrink-0 items-center justify-center overflow-hidden border"
        [class]="shape() === 'round' ? 'h-20 w-20 rounded-full' : 'h-24 w-40 rounded-xl'"
      >
        @if (value()) {
          <img [src]="value()" alt="" class="h-full w-full object-cover" />
        } @else {
          <i class="pi pi-image text-ink-200 text-2xl"></i>
        }
      </div>
      <div class="flex flex-col gap-2">
        <label
          class="bg-primary-50 text-primary-700 inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold"
        >
          <i class="pi pi-upload"></i>
          {{ value() ? 'Cambiar foto' : 'Subir foto' }}
          <input
            type="file"
            accept="image/*"
            class="hidden"
            (change)="onFile($event)"
            [disabled]="busy()"
          />
        </label>
        @if (value()) {
          <button
            type="button"
            class="text-ink-300 cursor-pointer border-none bg-transparent text-left text-xs hover:text-red-600"
            (click)="valueChange.emit(null)"
          >
            Quitar foto
          </button>
        }
        @if (error()) {
          <p class="text-xs text-red-600">El archivo no es una imagen válida.</p>
        }
      </div>
    </div>
  `,
})
export class ImageUpload {
  readonly value = input<string | null>(null);
  readonly shape = input<'round' | 'wide'>('round');
  /** Lado mayor tras comprimir; las portadas van más grandes que los avatares. */
  readonly maxDimension = input(480);
  readonly valueChange = output<string | null>();

  protected readonly busy = signal(false);
  protected readonly error = signal(false);

  protected async onFile(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];

    if (!file) {
      return;
    }

    this.busy.set(true);
    this.error.set(false);

    try {
      this.valueChange.emit(await fileToCompressedDataUrl(file, this.maxDimension()));
    } catch {
      this.error.set(true);
    } finally {
      this.busy.set(false);
      (event.target as HTMLInputElement).value = '';
    }
  }
}
