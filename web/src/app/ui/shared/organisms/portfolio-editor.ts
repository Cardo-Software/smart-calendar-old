import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';

import { ImageUpload } from './image-upload';

export interface PortfolioDraftItem {
  beforePhoto: string | null;
  afterPhoto: string | null;
}

/** Pares antes/después del portafolio; emite la lista completa en cada cambio. */
@Component({
  selector: 'app-portfolio-editor',
  imports: [ButtonModule, ImageUpload],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3">
      @for (item of items(); track $index; let index = $index) {
        <div
          class="border-line grid grid-cols-1 gap-4 rounded-xl border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-center"
        >
          <div>
            <p class="text-ink-300 mb-1 text-xs font-semibold uppercase">Antes</p>
            <app-image-upload
              [value]="item.beforePhoto"
              shape="wide"
              [maxDimension]="720"
              (valueChange)="patch(index, 'beforePhoto', $event)"
            />
          </div>
          <div>
            <p class="text-ink-300 mb-1 text-xs font-semibold uppercase">Después</p>
            <app-image-upload
              [value]="item.afterPhoto"
              shape="wide"
              [maxDimension]="720"
              (valueChange)="patch(index, 'afterPhoto', $event)"
            />
          </div>
          <p-button
            icon="pi pi-trash"
            severity="danger"
            [text]="true"
            ariaLabel="Eliminar"
            (onClick)="remove(index)"
          />
        </div>
      }
      <p-button
        icon="pi pi-plus"
        label="Agregar par antes/después"
        [outlined]="true"
        (onClick)="add()"
      />
    </div>
  `,
})
export class PortfolioEditor {
  readonly items = input<readonly PortfolioDraftItem[]>([]);
  readonly itemsChange = output<PortfolioDraftItem[]>();

  protected add(): void {
    this.itemsChange.emit([...this.items(), { beforePhoto: null, afterPhoto: null }]);
  }

  protected remove(index: number): void {
    this.itemsChange.emit(this.items().filter((_, i) => i !== index));
  }

  protected patch(index: number, field: keyof PortfolioDraftItem, value: string | null): void {
    this.itemsChange.emit(
      this.items().map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  }
}
