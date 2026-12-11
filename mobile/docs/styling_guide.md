# Styling Guide — Ionic + SCSS

Rules for every style written in this app. Applies to humans and AI agents.

## Core rules

1. **BEM, kebab-case, semantic.** `.profile-card__name--muted`, never `.blueTitle` or `.left-text`.
2. **Tokens, not literals.** Colors, spacing, radius, typography, z-index and durations come from `src/theme/_tokens.scss`.
3. **Max 2 levels of nesting.** Never style through DOM structure.
4. **No tag selectors, no IDs, no inline styles.** Style explicit classes.
5. **No `!important`** except when overriding unavoidable Ionic internals, with a comment saying why.
6. **Mobile-first.** Base styles target small screens; extend upward with `min-width`.
7. **Styles live with their component.** Global only when truly app-wide.
8. **Accessibility is not optional.** Visible focus, adequate contrast, ~44×44px touch targets.

## Theme files

```text
src/theme/
  _tokens.scss      # $variables: color, spacing, radius, type, z-index, motion
  _mixins.scss      # breakpoints, truncation, flex helpers, elevation
  _utilities.scss   # the few allowed .u- classes
  _verticals.scss   # the accent colour of each business type (--brand-*), light and dark
  _schemes.scss     # what changes with light/dark but not with the business type (--scheme-*): surfaces, lines, ink
  variables.scss    # Ionic's own CSS variable overrides (--ion-color-*)
src/global.scss     # imports the above; app-wide styles only
```

Tokens are SCSS `$variables`. They compile away, so they cannot be swapped at runtime — for Ionic component theming use Ionic's CSS variables in `variables.scss` instead.

The exception is colour, which changes at runtime in two ways:

- **The business type** (barbershop, salon, spa…). `_verticals.scss` holds one base colour per type and derives its few tones from it as `--brand-*` CSS variables, under `:root[data-vertical='…']`; `VerticalThemeService` sets that attribute from the screen being shown. That colour is only the accent —what is tapped—: surfaces stay neutral.
- **Light or dark mode.** `ColorSchemeService` puts Ionic's `.ion-palette-dark` class on `<html>` (the person's choice, or the phone's). Every business type has a dark version of its accent in `_verticals.scss`, and what doesn't depend on the type — the iOS surfaces, separators, fills, text, status colours — lives in `_schemes.scss` as `--scheme-*`.

The colour tokens in `_tokens.scss` (`$color-text-primary`, `$color-action-primary`, `$color-surface`, the float shadow…) point at those variables, so components keep using tokens and never read `--brand-*` or `--scheme-*` directly. That is also why a literal colour in a component is a bug: it stays the same in dark mode. To tint something with alpha, use `rgb(#{$brand-rgb} / 10%)` (or `$color-success-rgb`, etc.), never a literal.

Component SCSS files consume tokens via `@use`:

```scss
@use 'src/theme/tokens' as *;
@use 'src/theme/mixins' as *;
```

## Token scales

```scss
// Spacing
$spacing-2xs: 2px;  $spacing-xs: 4px;  $spacing-sm: 8px;
$spacing-md: 16px;  $spacing-lg: 24px; $spacing-xl: 32px; $spacing-2xl: 40px;

// Radius — los de iOS: 8 una pieza, 12 un control, 14 una tarjeta o un grupo
// de filas, 20 una hoja
$radius-sm: 8px; $radius-md: 12px; $radius-lg: 14px;
$radius-xl: 20px; $radius-full: 999px;

// Typography
$font-size-xs: 12px; $font-size-sm: 14px; $font-size-md: 16px;
$font-size-lg: 20px; $font-size-xl: 24px; $font-size-2xl: 34px; // el título grande de iOS
$font-weight-regular: 400; $font-weight-medium: 500;
$font-weight-semibold: 600; $font-weight-bold: 700;
$letter-spacing-title: -0.02em; // un título grande, apretado
$line-height-sm: 1.2; $line-height-md: 1.5; $line-height-lg: 1.7;

// Color — semantic names only, never $blue or $light-gray
$color-text-primary; $color-text-secondary; $color-text-on-action;
$color-text-muted;   // sólo chevrón, icono de adorno, placeholder o deshabilitado: no llega al 4.5:1 de un texto
$color-surface;      // el gris agrupado de iOS del fondo
$color-surface-card; // el blanco de lo que se apoya encima
$color-separator;    // la línea de un pelo entre filas de una misma tarjeta
$color-fill;         // el relleno translúcido de campos y controles apagados
$color-glass;        // el blanco translúcido de las barras que flotan
$blur-glass;         // el desenfoque que va con él
$color-surface-inverse; $color-text-on-inverse; // al revés que la app: la barra de la vista de cliente

// Sombra — una sola, para lo que flota: la barra de pestañas
$shadow-float;
$color-surface-tint; $color-action-primary; $color-action-primary-tint;
$color-success; $color-warning; $color-danger;

// Breakpoints — $bp-narrow es el teléfono más estrecho que se soporta y
// $width-page-max el ancho máximo de la columna en una pantalla grande
$bp-narrow: 360px; $width-page-max: 560px;
$bp-sm: 576px; $bp-md: 768px; $bp-lg: 992px; $bp-xl: 1200px;

// Z-index — never 9999
$z-base: 1; $z-dropdown: 100; $z-sticky: 200;
$z-overlay: 500; $z-modal: 1000; $z-toast: 1100;

// Motion
$duration-fast: 120ms; $duration-normal: 200ms; $duration-slow: 320ms;
```

Use `rem` for typography where scaling matters. Add a token before repeating a literal a second time.

## El material

La forma es la de iOS, también cuando corre en Android: Ionic va en
`mode: 'ios'` (fijado en `main.ts`) y la tipografía es la del sistema. Es el
iOS limpio: fondo gris agrupado, tarjetas blancas y planas encima —sin
sombra—, las filas de una lista dentro de una sola tarjeta con una línea de un
pelo entre ellas, títulos grandes en negrita y el color del giro **sólo en lo
que se toca**: el botón principal, lo elegido, los enlaces. Sin degradados.

Las pantallas principales llevan el título grande de iOS: un segundo
`ion-header collapse="condense"` al principio del contenido, con
`ion-toolbar class="page-header__large"` y `ion-title size="large"`. Ionic lo
encoge en la barra de arriba al desplazar. Las fichas de detalle y las hojas
se quedan con el título pequeño de la barra, como en iOS.

**No se escriben `background`, `box-shadow`, degradados ni bordes sueltos**: se
elige una de las piezas de `_mixins.scss`. Una tarjeta tampoco fija su radio —lo
trae el mixin— para que todas cambien a la vez.

| Mixin | Para qué |
|---|---|
| `card` | Una tarjeta: una ficha, un resumen, un bloque de la pantalla |
| `grouped-list` | El `<ul>` de una lista agrupada: las filas comparten una tarjeta |
| `grouped-item` | Su `<li>`: pone la línea de un pelo entre fila y fila |
| `grouped-row` | Lo que ocupa la fila —el botón—: sin fondo propio, del alto de un dedo |
| `section-label` | El rótulo gris encima de una lista agrupada |
| `large-title` | El título grande cuando no hay cabecera que lo ponga: la portada |
| `field` | La caja blanca de un campo de formulario sobre el fondo gris |
| `search-field` | El `ion-searchbar`, en blanco sobre el fondo gris |
| `segment` / `segment-option` | El segmento de iOS y sus botones |
| `raised` | Un control en reposo: chip, botón redondo, píldora |
| `selected` | Ese mismo control, elegido: se llena del color del giro |
| `well` | Un hueco: un campo dentro de una tarjeta blanca, una imagen, un hueco de carga |
| `hairline` | La línea entre dos filas de la misma tarjeta |
| `glass` | Una barra que flota sobre el contenido: cabecera y pestañas |
| `tappable` | Lo pulsable se apaga al tocarlo, como en iOS |
| `touch-area` | Estira a 44px de alto lo que se toca y mide menos —un enlace dentro de una frase— sin moverlo |
| `danger-notice` | El aviso de que algo falló: el `ion-note` con `role="alert"` de cada pantalla |
| `accent-fill` | Pieza de color macizo: un avatar, un icono de acción |
| `icon-tile` | El cuadrito con icono que encabeza una fila de lista |
| `cta` | El botón que cierra la pantalla. **Uno por pantalla, nunca dos** |
| `page-column` | Centra el contenido y lo frena en `$width-page-max` |

Las barras son la excepción a lo opaco, y la de pestañas lo único con sombra:
flota sobre el contenido. La cabecera y la de pestañas no tapan:
dejan pasar lo que se desliza por debajo, desenfocado y con el color subido. Ese
material es `glass`, y sólo se ve si el contenido pasa por detrás de verdad —de
eso se encarga la clase `.page-content`, que va en el `ion-content` de toda
página con cabecera—. Es el
único sitio donde va: una tarjeta desenfoca el fondo liso que tiene detrás, que
es no desenfocar nada, y paga contraste a cambio.

Los componentes de Ionic ya vienen con esa apariencia: antes de escribir
`--indicator-color` o `--background-checked`, comprueba si lo que quieres es lo
que el componente hace por defecto en modo iOS.

## Ionic components

Customize with Ionic's own CSS variables, applied through your own class:

```scss
.login-form__submit {
  --border-radius: #{$radius-full};
  --padding-start: #{$spacing-md};
  --padding-end: #{$spacing-md};
}
```

Wrap Ionic elements in BEM classes rather than styling the tag:

```html
<div class="login-form">
  <ion-item class="login-form__field">
    <ion-input class="login-form__input"></ion-input>
  </ion-item>
</div>
```

Never reach into Ionic's shadow structure — `ion-item .item-native .input-wrapper` breaks on upgrade. Never style bare `ion-card`, `ion-item` or `ion-label`. Don't fight platform behavior: no removed focus rings, no shrunken tap areas, no heavily reinvented inputs.

## Layout

Flexbox for one dimension, Grid for two. Space children with `gap` on the container, not `margin-bottom` on each child:

```scss
.order-list {
  display: flex;
  flex-direction: column;
  gap: $spacing-md;
}
```

Keep section spacing at the container level. Responsive changes should restructure layout, not micro-adjust a dozen font sizes.

Esto es una app de teléfono y se comporta como tal a cualquier ancho: el
`ion-content` de cada página lleva `page-column`, que reparte el sobrante como
margen a los dos lados en cuanto la pantalla pasa de `$width-page-max`. En una
tablet o en el navegador se ve una columna centrada sobre el fondo azul, no una
tarjeta de mil píxeles de ancho. Las barras de pestañas hacen lo mismo con
`max-width`; las hojas modales ya las frena Ionic por su cuenta.

## Empty states

Una lista sin nada no es una línea gris suelta: es `<app-empty-state>` (en
`shared/components/`), con el icono de lo que falta, un titular que lo dice y,
si la hay, la acción que lo arregla como contenido —el botón lo estiliza la
pantalla que lo pone—. La pantalla registra el icono con `addIcons`.

```html
<app-empty-state
  icon="people-outline"
  heading="Todavía no hay clientes"
  message="Aparecerán aquí en cuanto se registren en la app."
/>
```

## State

Visual, component-local state → BEM modifier: `.card--loading`, `.button--disabled`, `.tabs__item--active`. Never use a modifier without its base class (`class="button button--primary"`).

Transient JS-driven state may use `.is-` / `has-` (`.is-open`, `.has-error`), but prefer modifiers. Name by meaning: `--disabled`, not `--inactive-ish`; `--primary`, not `--blue`.

## Utilities

Allowed, but rare and single-purpose, always prefixed `u-`:

```scss
.u-text-center { text-align: center; }
.u-text-truncate { /* ... */ }
.u-visually-hidden { /* ... */ }
```

Never build components out of utility soup: `<div class="p-2 mt-3 text-center rounded shadow-sm">` is wrong. Semantic component classes win.

## Accessibility

- Replace focus styles, never delete them:
  ```scss
  .login-form__submit:focus-visible {
    outline: 2px solid $color-action-primary;
    outline-offset: 2px;
  }
  ```
- Keep text, icons and borders readable against their background.
- Interactive targets ≈44×44px minimum. Un enlace dentro de una frase llega con `touch-area`.
- El texto que hay que leer va en `$color-text-secondary` como poco; `$color-text-muted` no es para frases.
- Una barra de pestañas lleva el nombre de cada pestaña a la vista, no sólo el icono.
- Hide content only through `.u-visually-hidden` when screen readers still need it.
- Disabled and read-only elements must stay visually distinct and understandable.

## Animation

Animate `opacity` and `transform` only — not `width`, `height`, `top`, `left` or large shadows. Use the three duration tokens; don't invent new ones. Honor reduced motion:

```scss
@media (prefers-reduced-motion: reduce) {
  .modal { transition: none; animation: none; }
}
```

## Comments

Comment non-obvious Ionic overrides, workarounds and behavioral dependencies. Nothing else.

```scss
// Ionic resets padding on wrapped inputs; restore it for this layout
```

## Canonical example

```html
<section class="profile-card profile-card--featured">
  <div class="profile-card__header">
    <img class="profile-card__avatar" src="..." alt="User avatar" />
    <div class="profile-card__info">
      <h2 class="profile-card__name">Jane Doe</h2>
      <p class="profile-card__role">Product Designer</p>
    </div>
  </div>

  <div class="profile-card__actions">
    <ion-button class="profile-card__button">Follow</ion-button>
  </div>
</section>
```

```scss
@use 'src/theme/tokens' as *;
@use 'src/theme/mixins' as *;

.profile-card {
  padding: $spacing-md;

  @include card;

  &--featured {
    outline: 2px solid $color-action-primary;
  }

  &__header {
    display: flex;
    align-items: center;
    gap: $spacing-md;
  }

  &__avatar {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    object-fit: cover;
  }

  &__name {
    margin: 0;
    font-size: $font-size-lg;
    font-weight: 700;
  }

  &__role {
    margin: 0;
    color: $color-text-secondary;
    font-size: $font-size-sm;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    margin-top: $spacing-lg;
  }

  &__button {
    --border-radius: #{$radius-full};
  }
}
```

## Checklist before writing styles

- [ ] Clear block name, BEM-compliant elements and modifiers
- [ ] Every repeated value pulled from a token
- [ ] No literal colours: it has to read in light and dark mode
- [ ] Surfaces and depth through the material mixins, never loose shadows
- [ ] Nothing overflows sideways at `$bp-narrow`, nothing stretches past `$width-page-max`
- [ ] Nesting ≤ 2 levels, no tag or ID selectors
- [ ] Ionic customized via its CSS variables, no shadow-DOM selectors
- [ ] Mobile-first, breakpoints from `$bp-*`
- [ ] Focus visible, contrast adequate, touch targets ≥ 44px
- [ ] Utilities only where genuinely justified
- [ ] Another developer would understand each class immediately

When in doubt: simpler, more explicit, more modular.
