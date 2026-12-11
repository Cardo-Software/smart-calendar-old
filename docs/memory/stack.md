# Stack

Hechos verificables del stack. Append-only; una entrada por hecho, con fecha.

- 2026-09-14 — **Backend**: NestJS 11 sobre Fastify 5, TypeORM 0.3 + mysql2,
  MySQL 8.x, Node 22. Sustituye a Prisma 7 (ver
  [ADR 0001](decisions/0001-typeorm-over-prisma.md)).
- 2026-09-14 — **Esquema**: migraciones SQL forward-only en `api/database/NN_*.sql`
  aplicadas por `npm run db:migrate` (`api/database/scripts/migrate.ts`), que
  registra cada versión en `schema_migrations`. Cada migración lleva su
  `api/database/schema/NN_*.md`.
- 2026-09-14 — **Auth**: JWT propio (`@nestjs/jwt`) con par access/refresh;
  bcryptjs para contraseñas. Todo token lleva `businessId`.
- 2026-10-02 — **Correo**: API de Resend (`RESEND_API_KEY`, `MAIL_FROM`); sin
  clave el envío sólo se registra en el log. Sustituye a nodemailer/SMTP
  (`SMTP_*`), retirado: una clave en vez de host/puerto/TLS, y sin depender de
  que el hosting deje salir por el 465/587. El remitente tiene que ser de un
  dominio verificado en Resend. Los correos se envuelven con
  `renderMailDocument` (viewport, preheader y media query a 600px).
- 2026-09-14 — **Cron**: `@nestjs/schedule`, habilitable con
  `SCHEDULER_ENABLED` (por defecto `true`).
- 2026-09-14 — **Frontend**: Angular 21.2 standalone + PrimeNG 21 (preset Aura
  personalizado) + Tailwind v4 (`@tailwindcss/postcss`) + Transloco
  (`@jsverse/transloco`). Tests con vitest vía `ng test` (ver
  [ADR 0005](decisions/0005-vitest-on-web.md)). Angular 22 aún no está
  publicado a esta fecha; el doc de arquitectura lo cita como objetivo.
- 2026-09-14 — **Tests API**: jest 30 + ts-jest, `*.spec.ts` junto al código,
  sin BD (stubs de `Repository<Entity>` y de los adapters abstractos).
