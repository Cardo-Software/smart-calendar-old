import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Ilustración plana del mockup: el barbero entre dos postes de barbería.
 *
 * Va como SVG en línea (y no como imagen) para que herede los colores de la
 * marca, escale sin pesar y no añada una petición más al primer pintado de
 * la portada, que es justo donde se muestra.
 *
 * Los ids del `defs` llevan prefijo porque el SVG puede aparecer más de una
 * vez en la misma página y los ids son globales al documento.
 */
@Component({
  selector: 'app-barber-illustration',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 320 320"
      class="h-full w-full"
      role="img"
      aria-labelledby="barber-illustration-title"
    >
      <title id="barber-illustration-title">Barbero entre dos postes de barbería</title>

      <defs>
        <pattern
          id="barber-illustration-stripes"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect width="16" height="16" fill="#ffffff" />
          <rect width="6" height="16" fill="#1d4ed8" />
          <rect x="8" width="6" height="16" fill="#102b77" />
        </pattern>
      </defs>

      <!-- Postes de barbería, uno a cada lado y por detrás del barbero. -->
      @for (pole of poles; track pole) {
        <g [attr.transform]="'translate(' + pole + ' 72)'">
          <circle cx="15" cy="-9" r="7" fill="#14284b" />
          <rect width="30" height="16" rx="8" fill="#1d4ed8" />
          <rect x="3" y="16" width="24" height="104" fill="url(#barber-illustration-stripes)" />
          <rect x="3" y="16" width="7" height="104" fill="#ffffff" opacity="0.35" />
          <rect y="120" width="30" height="16" rx="8" fill="#1d4ed8" />
        </g>
      }

      <!-- Cuello y torso -->
      <rect x="146" y="176" width="28" height="52" rx="12" fill="#eab892" />
      <path d="M86 320c0-52 33-86 74-86s74 34 74 86z" fill="#7795e8" />
      <path d="M136 240l24 28 24-28a76 76 0 0 0-48 0z" fill="#4a71e0" />

      <!-- Overol: tirantes y peto -->
      <rect
        x="124"
        y="242"
        width="13"
        height="32"
        rx="6"
        fill="#1d4ed8"
        transform="rotate(-12 130 258)"
      />
      <rect
        x="183"
        y="242"
        width="13"
        height="32"
        rx="6"
        fill="#1d4ed8"
        transform="rotate(12 189 258)"
      />
      <rect x="128" y="266" width="64" height="54" rx="10" fill="#1d4ed8" />
      <rect x="145" y="282" width="30" height="24" rx="5" fill="#102b77" />
      <path
        d="M153 288v12M167 288v12"
        stroke="#d2dcf7"
        stroke-width="3"
        stroke-linecap="round"
      />

      <!-- Cabeza -->
      <circle cx="116" cy="154" r="8" fill="#eab892" />
      <circle cx="204" cy="154" r="8" fill="#eab892" />
      <circle cx="160" cy="150" r="45" fill="#f6cba6" />

      <!-- Barba -->
      <path
        d="M117 142c0 8 0 18 2 28 4 24 20 42 41 42s37-18 41-42c2-10 2-20 2-28-6 4-10 14-12 24-2 10-8 12-14 10-6-2-10-6-17-6s-11 4-17 6c-6 2-12 0-14-10-2-10-6-20-12-24z"
        fill="#14284b"
      />

      <!-- Cabello -->
      <path
        d="M160 96c-27 0-47 19-47 44 0 5 .5 10 1.5 14 1-20 8-30 21-33 9-2 16 2 24.5 2s15.5-4 24.5-2c13 3 20 13 21 33 1-4 1.5-9 1.5-14 0-25-20-44-47-44z"
        fill="#14284b"
      />

      <!-- Rasgos -->
      <path
        d="M136 140q10-6 20-1M164 139q10-5 20 1"
        stroke="#14284b"
        stroke-width="4.5"
        stroke-linecap="round"
        fill="none"
      />
      <circle cx="146" cy="152" r="4.5" fill="#14284b" />
      <circle cx="174" cy="152" r="4.5" fill="#14284b" />
      <path
        d="M160 152v12q0 4-5 5"
        stroke="#e3a97f"
        stroke-width="3.5"
        stroke-linecap="round"
        fill="none"
      />
      <path
        d="M145 173c5-5 10-3 15 0 5-3 10-5 15 0-4 7-11 7-15 3-4 4-11 4-15-3z"
        fill="#14284b"
      />
    </svg>
  `,
})
export class BarberIllustration {
  /** Desplazamiento horizontal de cada poste dentro del lienzo de 320. */
  protected readonly poles = [40, 250];
}
