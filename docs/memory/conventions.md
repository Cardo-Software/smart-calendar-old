# Conventions

Append-only. Cada entrada: fecha, regla, evidencia.

- 2026-09-14 — Identificadores en inglés (clases, métodos, columnas, claves
  i18n); copy de usuario y `message` de errores en español. Evidencia:
  `api/src/api/common/exceptions/*.ts`, `web/src/assets/i18n/es-MX/*.json`.
- 2026-09-14 — Columnas `snake_case` con `name:` explícito en cada
  `@Column`; nunca inferidas del nombre TS. Evidencia:
  `api/src/domain/smart_calendar/entities/booking/booking.entity.ts`.
- 2026-09-14 — Un caso de uso = una carpeta `services/<use-case>/` con
  `*.api.ts` (contrato abstracto = token DI), `*.service.ts`, `*.spec.ts`,
  `index.ts` (re-export + `Provider`). Los controladores inyectan el `*Api`.
- 2026-09-14 — Toda consulta de un tenant filtra por `business_id` tomado de
  `actor.businessId` (JWT), jamás del body. Un recurso ajeno responde 404.
  Evidencia: `api/src/api/resources/services/get-resource/get-resource.service.ts`.
- 2026-09-14 — Códigos de error: strings `SCREAMING_SNAKE_CASE` únicos en
  `api/src/api/common/exceptions/codes.exception.ts`; el frontend traduce por
  código (`errors.<CODE>`), nunca muestra `message` crudo. Ver
  [ADR 0004](decisions/0004-string-error-codes.md).
- 2026-09-14 — Paginación: `?limit=&offset=`; el caso de uso devuelve
  `Paginated<T>` y el interceptor lo baja a `meta.pagination`.
- 2026-09-14 — Fechas: días como `YYYY-MM-DD` y horas como `HH:mm` en la API;
  instantes en UTC en BD (`DATETIME(0)`), interpretados con la zona horaria
  del negocio (`business.timezone`).
- 2026-09-14 — Web: ninguna pantalla inyecta `HttpClient`; sólo
  `data/<feature>/*.service.ts`, con `environment.apiBaseUrl`.
- 2026-09-14 — Web: todo texto visible pasa por Transloco (scope por
  página + `common`); `npm run lint:i18n` verifica las claves.
- 2026-09-14 — Web: rutas siempre lazy (`loadComponent`); sesión en
  `sessionStorage`.
- 2026-09-14 — Vocabulario por vertical centralizado en
  `web/src/app/core/domain/business/vertical.presets.ts`; las plantillas no
  condicionan por `business.type` directamente.
