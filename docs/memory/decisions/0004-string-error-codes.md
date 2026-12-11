# ADR 0004: Códigos de error string en un catálogo único

- **Status:** accepted
- **Date:** 2026-09-14
- **Deciders:** Claude
- **Supersedes:** —
- **Related:** [intent](../../plans/2026-09-14-saas-smart-calendar/intent.md)

## Context
El documento del backend muestra códigos numéricos (`code: 1011`); el del
frontend exige traducir "por STRING code estable". El piloto ya usa
strings (`SLOT_NOT_AVAILABLE`) y el envelope de error
`{ type, action, code, message, parameters }` coincide con el documento.

## Decision
Los códigos son strings `SCREAMING_SNAKE_CASE`, declarados una sola vez en
`api/src/api/common/exceptions/codes.exception.ts` (objeto `as const`).
Cada excepción se lanza con un código del catálogo; el frontend traduce
`errors.<CODE>` con Transloco y nunca muestra `message` crudo.

## Alternatives considered
- Numéricos con catálogo paralelo de mensajes: obliga a mantener una tabla
  de traducción número a clave en el frontend sin ganancia.

## Consequences
- (+) Legibles en logs y en claves i18n sin tabla intermedia.
- (-) Un typo compila si no se usa el catálogo. Mitigación: el constructor
  de `ServerException` tipa `code` como `ErrorCode` (unión del catálogo).

## Verification
`tsc` falla si se pasa un string fuera de `ErrorCode`.
