import { ChangeDetectionStrategy, Component } from '@angular/core';

/** La cita gratis de la tarjeta de sellos: junto al estado, mismo tamaño. */
@Component({
  selector: 'app-free-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <span
      class="bg-primary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap text-white"
    >
      <i class="pi pi-gift text-[0.65rem]" aria-hidden="true"></i>
      Gratis
    </span>
  `,
})
export class FreeBadge {}
