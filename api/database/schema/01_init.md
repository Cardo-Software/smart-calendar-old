# 01_init — esquema inicial de Smart Calendar

Fecha: 2026-09-14. Sustituye por completo el esquema Prisma del piloto
(BD `citas`); la nueva BD es `smart_calendar`.

## Tables

### schema_migrations
Registro del runner (`database/scripts/migrate.ts`).

| Column | Type | Notes |
|---|---|---|
| version | INT UNSIGNED PK | número `NN` del archivo |
| name | VARCHAR(120) | nombre del archivo |
| applied_at | DATETIME(3) | |

### business (tenant)
| Column | Type | Notes |
|---|---|---|
| id | CHAR(36) PK | UUID generado por la app |
| slug | VARCHAR(60) UNIQUE | URL pública `/n/:slug` |
| name | VARCHAR(120) | |
| type | ENUM | BARBERSHOP, SALON, SPA, CLINIC, RESTAURANT, OTHER |
| timezone | VARCHAR(64) | IANA; "ahora" se calcula por negocio |
| address, phone, contact_email | NULL | |
| photo | LONGTEXT NULL | data URL de la portada pública |
| headline, description | NULL | texto de la página pública |
| google_review_url | VARCHAR(255) NULL | |
| reminders_enabled | TINYINT(1) | default 1 |
| reminder_hours_before | SMALLINT UNSIGNED | default 24 |

Indexes: `uq_business_slug(slug)`.

### account
Cuentas de administración. `email` único **global**.

| Column | Type | Notes |
|---|---|---|
| business_id | FK business | RESTRICT |
| email | VARCHAR(255) UNIQUE | |
| password_hash | VARCHAR(255) | bcrypt |
| role | ENUM(OWNER, STAFF) | |

Indexes: `uq_account_email`, `ix_account_business`.

### client
Ficha + credencial del cliente **por negocio** (ADR 0003).

| Column | Type | Notes |
|---|---|---|
| business_id | FK business | |
| name, phone | | |
| email | NULL | canal de notificaciones |
| password_hash | NULL | NULL = mostrador sin acceso |

Indexes: `uq_client_business_phone`, `uq_client_business_email`,
`ix_client_business_name`.

### resource
| Column | Type | Notes |
|---|---|---|
| kind | ENUM(STAFF, TABLE, ROOM) | |
| capacity | SMALLINT NULL | comensales máximos (mesas) |
| archived_at | NULL | baja lógica |

Indexes: `ix_resource_business_archived`.

### resource_portfolio_item, resource_schedule
Igual que en el piloto (`barber_portfolio_item`, `availability_slot`), con
`resource_id`. Horario en minutos desde medianoche.

### service
Por negocio (antes por barbero). `price DECIMAL(10,2) NULL`.
Indexes: `uq_service_business_name`, `ix_service_business_archived`.

### resource_service
N:M recurso ↔ servicio. PK compuesta; CASCADE en ambos lados.

### booking
| Column | Type | Notes |
|---|---|---|
| business_id, resource_id, service_id, client_id | FK RESTRICT | |
| starts_at, ends_at | DATETIME(0) | hora local del negocio como UTC |
| status | ENUM | PENDING, CONFIRMED, CANCELLED, COMPLETED, NO_SHOW |
| party_size | SMALLINT NULL | restaurantes |
| notes | VARCHAR(500) NULL | |
| reminder_sent_at | NULL | idempotencia del cron |

Indexes: `(business_id, starts_at)`, `(resource_id, starts_at)`,
`(client_id, starts_at)`, `(status, starts_at)`.

## Data Flow

1. `POST /auth/signup-business` → `business` + `account(OWNER)` en una tx.
2. El dueño crea `resource`, `service`, `resource_service`,
   `resource_schedule`.
3. `GET /public/:slug/resources/:id/availability` = `resource_schedule` −
   `booking` vivas del día.
4. `POST /me/bookings` / `POST /bookings` → chequeo de solape + INSERT en la
   misma tx.
5. Cron cada 10 min: `booking` con `reminder_sent_at IS NULL` y
   `starts_at <= now + business.reminder_hours_before` → correo →
   `reminder_sent_at = now`.
