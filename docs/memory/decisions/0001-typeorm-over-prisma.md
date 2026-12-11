# ADR 0001: TypeORM sustituye a Prisma en la capa de datos

- **Status:** accepted
- **Date:** 2026-09-14
- **Deciders:** usuario (marco) + Claude
- **Supersedes:** —
- **Related:** [intent](../../plans/2026-09-14-saas-smart-calendar/intent.md)

## Context
El piloto usaba Prisma 7 (`api/prisma/schema.prisma`, adapters en
`api/src/domain/db/*`). El documento de arquitectura del backend exige
TypeORM 0.3 + mysql2, entidades Data Mapper con barrel explícito y
migraciones SQL forward-only. El usuario eligió migrar ahora, aprovechando
que el modelo de datos cambia por completo al pasar a multi-tenant.

## Decision
La capa de datos es TypeORM 0.3 sobre mysql2. Entidades en
`api/src/domain/smart_calendar/entities/<table>/` (entity + interface),
barrel `entities/index.ts` como única lista para `TypeOrmModule.forRoot`.
El esquema vive en `api/database/NN_*.sql`; `synchronize` está siempre en
`false`. Se elimina todo rastro de Prisma (`prisma/`, `src/generated`,
`@prisma/*`).

## Alternatives considered
- Mantener Prisma y aplicar sólo el resto del documento: menos esfuerzo,
  pero deja la capa de datos fuera de la arquitectura de referencia.
  Rechazada por el usuario.
- TypeORM con `synchronize: true` en desarrollo: rechazada; el documento
  prohíbe alterar el esquema fuera de `database/`.

## Consequences
- (+) Alineación total con el documento; consultas tipadas con find-options y
  QueryBuilder con parámetros nombrados.
- (-) Reescritura de los 7 repositorios y de los 20 specs; TypeORM no genera
  tipos de select parciales como Prisma, así que las proyecciones se
  declaran a mano en `support/`.
- Riesgo: raw SQL "por comodidad". Mitigación: Iron Law #1 y revisión.

## Verification
`grep -r "prisma" api/src api/package.json` devuelve vacío;
`npm run db:migrate && npm test` en `api/` en verde.
