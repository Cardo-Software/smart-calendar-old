# Modelo de datos (entidad-relación)

El esquema vive en `api/database/NN_*.sql` (migraciones forward-only) y está
documentado en `api/database/schema/`. Todas las tablas del negocio cuelgan de
`business`: es la llave del multi-tenant
([ADR 0002](../memory/decisions/0002-row-level-tenancy.md)).

```mermaid
erDiagram
  business ||--|{ account : "la administran"
  business ||--o{ client : "tiene"
  business ||--o{ resource : "ofrece"
  business ||--o{ service : "ofrece"
  business ||--o{ booking : "recibe"
  resource ||--o{ resource_schedule : "trabaja en"
  resource ||--o{ resource_portfolio_item : "muestra"
  resource ||--o{ resource_service : "presta"
  service ||--o{ resource_service : "lo prestan"
  resource ||--o{ booking : "atiende"
  service ||--o{ booking : "se reserva en"
  client ||--o{ booking : "reserva"

  business {
    char36 id PK
    varchar slug UK "la URL: /n/:slug"
    varchar name
    enum type "BARBERSHOP · SALON · SPA · CLINIC · RESTAURANT · OTHER"
    varchar timezone "America/Mexico_City"
    varchar address
    varchar phone
    varchar contact_email
    longtext photo
    varchar headline
    varchar description
    varchar google_review_url
    tinyint reminders_enabled
    smallint reminder_hours_before "24"
  }

  account {
    char36 id PK
    char36 business_id FK
    varchar email UK "único en toda la plataforma"
    varchar password_hash
    varchar name
    enum role "OWNER · STAFF"
  }

  client {
    char36 id PK
    char36 business_id FK
    varchar name
    varchar phone "único por negocio"
    varchar email "único por negocio"
    varchar password_hash "NULL = cliente de mostrador"
  }

  resource {
    char36 id PK
    char36 business_id FK
    varchar name
    enum kind "STAFF · TABLE · ROOM"
    varchar description
    longtext photo
    smallint capacity "mesas y salas"
    datetime archived_at "NULL = activo"
  }

  resource_schedule {
    char36 id PK
    char36 resource_id FK
    tinyint weekday
    smallint start_minute "minutos desde medianoche"
    smallint end_minute
  }

  resource_portfolio_item {
    char36 id PK
    char36 resource_id FK
    longtext before_photo
    longtext after_photo
    smallint sort_order
  }

  service {
    char36 id PK
    char36 business_id FK
    varchar name "único por negocio"
    smallint duration_minutes
    decimal price
    datetime archived_at "NULL = activo"
  }

  resource_service {
    char36 resource_id PK, FK
    char36 service_id PK, FK
  }

  booking {
    char36 id PK
    char36 business_id FK
    char36 resource_id FK
    char36 service_id FK
    char36 client_id FK
    datetime starts_at "hora local del negocio"
    datetime ends_at
    enum status "PENDING · CONFIRMED · CANCELLED · COMPLETED · NO_SHOW"
    smallint party_size "comensales"
    varchar notes
    datetime reminder_sent_at
    datetime cancelled_at
    enum cancelled_by "CLIENT · BUSINESS"
  }
```

Las columnas `created_at` y `updated_at`, que llevan casi todas las tablas, no
aparecen en el diagrama.

## Reglas que no se ven en el diagrama

- **Borrado.** Un negocio, recurso, servicio o cliente con reservas no se
  borra (`ON DELETE RESTRICT`); recursos y servicios se archivan con
  `archived_at`. Horarios, portafolio y `resource_service` se borran en
  cascada con su recurso.
- **Clientes por negocio.** La misma persona en dos negocios son dos filas de
  `client` ([ADR 0003](../memory/decisions/0003-per-business-client-accounts.md)).
  Teléfono y email son únicos dentro de cada negocio, no en la plataforma.
- **Turnos partidos.** Un recurso puede tener varias filas de
  `resource_schedule` el mismo día.
- **Solapes.** Que dos citas no choquen se valida en una transacción al
  reservar, no con un índice único, para poder reutilizar el hueco de una cita
  cancelada.
- **Horas.** `starts_at` y `ends_at` guardan la hora local del negocio
  codificada como UTC. `ends_at` se calcula con la duración que tenía el
  servicio al reservar.
- **Cancelaciones.** `cancelled_at` y `cancelled_by` (migración 02) permiten
  aplicar la política del cliente: como mucho una cancelación por semana.
- **Migraciones.** La tabla `schema_migrations` registra las que ya se
  aplicaron.
