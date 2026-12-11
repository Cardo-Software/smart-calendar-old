import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, imageOutline, trashOutline } from 'ionicons/icons';

import type { PortfolioItem } from '../../../api/resources.types';
import { SkeletonComponent } from '../../../shared/components/skeleton.component';
import { fileToCompressedDataUrl } from '../../../shared/utils/image-file';

/** Una fila en edición: puede estar a medias mientras se eligen las fotos. */
interface PortfolioRow {
  beforePhoto: string | null;
  afterPhoto: string | null;
}

/**
 * Los antes y después que el barbero enseña en su portafolio. Como el
 * horario, el backend sustituye la lista entera, así que aquí se edita una
 * copia y se manda completa; las filas a las que les falte una de las dos
 * fotos se quedan fuera, porque media pareja no cuenta nada.
 */
@Component({
  selector: 'app-portfolio-editor',
  imports: [IonButton, IonIcon, IonSpinner, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-editor.component.html',
  styleUrls: ['./portfolio-editor.component.scss'],
})
export class PortfolioEditorComponent {
  readonly items = input.required<PortfolioItem[]>();
  readonly isLoading = input(false);
  readonly isSaving = input(false);
  readonly save = output<{ beforePhoto: string; afterPhoto: string }[]>();

  /** Los dos lados de cada pareja, en el orden en que se leen. */
  readonly sides = ['before', 'after'] as const;

  readonly rows = signal<PortfolioRow[]>([]);
  /** Índice y lado de la foto que se está procesando, p. ej. "0-before". */
  readonly uploadingSlot = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    addIcons({ addOutline, imageOutline, trashOutline });

    effect(() =>
      this.rows.set(
        this.items().map((item) => ({
          beforePhoto: item.beforePhoto,
          afterPhoto: item.afterPhoto,
        })),
      ),
    );
  }

  addRow(): void {
    this.rows.update((rows) => [...rows, { beforePhoto: null, afterPhoto: null }]);
  }

  removeRow(index: number): void {
    this.rows.update((rows) => rows.filter((_, position) => position !== index));
  }

  isUploading(index: number, side: 'before' | 'after'): boolean {
    return this.uploadingSlot() === `${index}-${side}`;
  }

  photoOf(row: PortfolioRow, side: 'before' | 'after'): string | null {
    return side === 'before' ? row.beforePhoto : row.afterPhoto;
  }

  /** La foto sólo se guarda en la fila; al backend va con el resto. */
  async choosePhoto(
    event: Event,
    index: number,
    side: 'before' | 'after',
  ): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file || this.uploadingSlot()) {
      return;
    }

    this.uploadingSlot.set(`${index}-${side}`);
    this.errorMessage.set(null);

    let dataUrl: string;

    try {
      dataUrl = await fileToCompressedDataUrl(file);
    } catch {
      this.uploadingSlot.set(null);
      this.errorMessage.set('No se pudo leer la imagen. Prueba con otra foto.');
      return;
    }

    this.rows.update((rows) =>
      rows.map((row, position) =>
        position === index
          ? {
              ...row,
              ...(side === 'before'
                ? { beforePhoto: dataUrl }
                : { afterPhoto: dataUrl }),
            }
          : row,
      ),
    );
    this.uploadingSlot.set(null);
  }

  submit(): void {
    const complete = this.rows().filter(
      (row) => row.beforePhoto && row.afterPhoto,
    );

    this.save.emit(
      complete.map((row) => ({
        beforePhoto: row.beforePhoto as string,
        afterPhoto: row.afterPhoto as string,
      })),
    );
  }
}
