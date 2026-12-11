import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { initials } from '../../../common/initials';

/**
 * Avatar circular: la foto si la hay, las iniciales si no. `tone` elige el
 * fondo: primario para personas, tinta para el negocio/cuenta.
 */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `
    @if (photo()) {
      <img [src]="photo()" alt="" class="rounded-full object-cover" [class]="sizeClass()" />
    } @else {
      <span
        class="flex items-center justify-center rounded-full font-semibold text-white"
        [class]="sizeClass() + ' ' + toneClass()"
      >
        {{ letters() }}
      </span>
    }
  `,
})
export class AvatarInitials {
  readonly name = input.required<string>();
  readonly photo = input<string | null>(null);
  readonly size = input<'sm' | 'md' | 'lg' | 'xl'>('md');
  readonly tone = input<'primary' | 'ink'>('primary');

  protected readonly letters = computed(() => initials(this.name()));
  protected readonly sizeClass = computed(
    () =>
      ({
        sm: 'h-8 w-8 text-xs',
        md: 'h-10 w-10 text-sm',
        lg: 'h-14 w-14 text-lg',
        xl: 'h-20 w-20 text-2xl',
      })[this.size()],
  );
  protected readonly toneClass = computed(() =>
    this.tone() === 'primary' ? 'bg-primary' : 'bg-ink-500',
  );
}
