# ADR 0005: vitest como runner de tests en web

- **Status:** accepted
- **Date:** 2026-09-14
- **Deciders:** Claude
- **Supersedes:** —
- **Related:** [intent](../../plans/2026-09-14-saas-smart-calendar/intent.md)

## Context
El documento del frontend cita jest + jsdom. Angular 21 (`@angular/build`)
trae vitest como runner de `ng test` y el proyecto ya lo tiene configurado
(`web/package.json`, `tsconfig.spec.json`).

## Decision
Se mantiene vitest vía `ng test`. Lo que el documento fija de verdad (spec
junto a cada componente/servicio, `apiBaseUrl: '/api'` en el entorno de
pruebas, specs de claves i18n por página) se cumple igual.

## Alternatives considered
- Migrar a jest + jest-preset-angular: configuración extra sin beneficio
  funcional y fuera del camino soportado por Angular CLI 21.

## Consequences
- (+) Cero configuración adicional; el builder de Angular compila los specs.
- (-) Sintaxis `vi.fn()` en lugar de `jest.fn()`.

## Verification
`npm test` en `web/` ejecuta los specs con vitest.
