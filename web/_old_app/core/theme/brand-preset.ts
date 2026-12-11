import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * Tema de marca: azul de barbería como color primario, sobre la base de Aura.
 *
 * La paleta de la app es azul y blanco, así que el azul toma el rol primario
 * (botones, foco, estados activos) y el blanco —un gris casi blanco con matiz
 * azul— el de superficie. El azul marino de `brand-navy` queda como tinta de
 * textos y como acento oscuro para lo que debe distinguirse del primario.
 *
 * La escala completa se generó igual que la utilidad `palette()` de PrimeUIX a
 * partir de #1D4ED8: los tonos claros mezclan el 500 con blanco y los oscuros
 * lo multiplican, para que los diez deriven del mismo color y no de aproximar
 * cada uno a mano.
 */
export const BrandPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#f4f6fd',
      100: '#d2dcf7',
      200: '#a5b8ef',
      300: '#7795e8',
      400: '#4a71e0',
      500: '#1d4ed8',
      600: '#1942b8',
      700: '#143797',
      800: '#102b77',
      900: '#0c1f56',
      950: '#071436',
    },
    colorScheme: {
      light: {
        /*
         * Aura apoya sus superficies en la escala "slate" y arranca en blanco
         * puro. El estilo neumórfico necesita lo contrario: un único gris casi
         * blanco con matiz azul, y que el tono 0 —el que usan tarjetas,
         * diálogos y campos— sea exactamente el fondo de la página, para que
         * nada se recorte contra ella y el relieve lo den sólo las sombras.
         */
        surface: {
          0: '#edf0f5',
          50: '#f4f6f9',
          100: '#e8ecf3',
          200: '#d7dce8',
          300: '#bfc7d9',
          400: '#a0abc3',
          500: '#8390ad',
          600: '#6a7691',
          700: '#545e75',
          800: '#3e4658',
          900: '#2a303c',
          950: '#191d24',
        },
      },
    },
  },
});
