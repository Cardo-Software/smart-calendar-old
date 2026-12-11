# ADR 0002: Multi-tenant por fila con el tenant en el JWT

- **Status:** accepted
- **Date:** 2026-09-14
- **Deciders:** Claude (propuesta) + usuario (aprobación del plan)
- **Supersedes:** —
- **Related:** [intent](../../plans/2026-09-14-saas-smart-calendar/intent.md)

## Context
Smart Calendar sirve a muchos negocios independientes desde una sola API y
una sola base de datos. Hace falta aislar los datos de cada negocio sin
multiplicar despliegues.

## Decision
Toda tabla de negocio lleva `business_id` (FK a `business`). El tenant viaja
en el JWT (`businessId`) y cada caso de uso filtra por `actor.businessId`;
nunca se acepta un `businessId` del body. Un recurso que no pertenece al
tenant responde 404, no 403. Las rutas públicas identifican al negocio por
`slug` en la URL (`/public/:slug/...`).

## Alternatives considered
- Base de datos por tenant: aislamiento máximo, pero operación y migraciones
  N veces más caras para PyMEs.
- Esquema por tenant en MySQL: mismo coste operativo que BD por tenant.
- `businessId` como cabecera o parámetro: rechazado, el cliente podría
  falsificarlo.

## Consequences
- (+) Un solo esquema, migraciones únicas, consultas simples con un índice
  compuesto `(business_id, ...)`.
- (-) Cada consulta debe recordar el filtro. Mitigación: los casos de uso
  reciben `actor` obligatorio y los specs cubren el caso "recurso ajeno ->
  404".

## Verification
Specs con el caso "otro negocio" en `api/src/api/**/services/**/*.spec.ts`.
