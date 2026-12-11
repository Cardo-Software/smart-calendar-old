-- 01_init.sql — esquema inicial de Smart Calendar (SaaS multi-negocio).
-- Forward-only: nunca se edita una migración aplicada; se añade la siguiente.
-- Documentación: schema/01_init.md

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     INT UNSIGNED NOT NULL,
  name        VARCHAR(120) NOT NULL,
  applied_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- Tenant
-- ---------------------------------------------------------------------------

CREATE TABLE business (
  id                     CHAR(36)      NOT NULL,
  slug                   VARCHAR(60)   NOT NULL,
  name                   VARCHAR(120)  NOT NULL,
  type                   ENUM('BARBERSHOP','SALON','SPA','CLINIC','RESTAURANT','OTHER') NOT NULL,
  timezone               VARCHAR(64)   NOT NULL DEFAULT 'America/Mexico_City',
  address                VARCHAR(255)  NULL,
  phone                  VARCHAR(32)   NULL,
  contact_email          VARCHAR(255)  NULL,
  photo                  LONGTEXT      NULL,
  headline               VARCHAR(120)  NULL,
  description            VARCHAR(500)  NULL,
  google_review_url      VARCHAR(255)  NULL,
  reminders_enabled      TINYINT(1)    NOT NULL DEFAULT 1,
  reminder_hours_before  SMALLINT UNSIGNED NOT NULL DEFAULT 24,
  created_at             DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at             DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_business_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Cuentas que administran un negocio. Email único en toda la plataforma para
-- que el login del dueño no necesite indicar negocio.
CREATE TABLE account (
  id             CHAR(36)     NOT NULL,
  business_id    CHAR(36)     NOT NULL,
  email          VARCHAR(255) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  name           VARCHAR(120) NOT NULL,
  role           ENUM('OWNER','STAFF') NOT NULL DEFAULT 'OWNER',
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_account_email (email),
  KEY ix_account_business (business_id),
  CONSTRAINT fk_account_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Ficha del cliente DENTRO de un negocio (ADR 0003). password_hash NULL =
-- cliente de mostrador sin acceso a la app.
CREATE TABLE client (
  id             CHAR(36)     NOT NULL,
  business_id    CHAR(36)     NOT NULL,
  name           VARCHAR(120) NOT NULL,
  phone          VARCHAR(32)  NOT NULL,
  email          VARCHAR(255) NULL,
  password_hash  VARCHAR(255) NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_client_business_phone (business_id, phone),
  UNIQUE KEY uq_client_business_email (business_id, email),
  KEY ix_client_business_name (business_id, name),
  CONSTRAINT fk_client_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------

-- Lo que se reserva: un profesional (STAFF), una mesa (TABLE) o una sala.
CREATE TABLE resource (
  id           CHAR(36)     NOT NULL,
  business_id  CHAR(36)     NOT NULL,
  name         VARCHAR(120) NOT NULL,
  kind         ENUM('STAFF','TABLE','ROOM') NOT NULL DEFAULT 'STAFF',
  description  VARCHAR(160) NULL,
  photo        LONGTEXT     NULL,
  capacity     SMALLINT UNSIGNED NULL,
  archived_at  DATETIME(3)  NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_resource_business_archived (business_id, archived_at),
  CONSTRAINT fk_resource_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE resource_portfolio_item (
  id            CHAR(36)  NOT NULL,
  resource_id   CHAR(36)  NOT NULL,
  before_photo  LONGTEXT  NOT NULL,
  after_photo   LONGTEXT  NOT NULL,
  sort_order    SMALLINT UNSIGNED NOT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_portfolio_resource_order (resource_id, sort_order),
  CONSTRAINT fk_portfolio_resource FOREIGN KEY (resource_id) REFERENCES resource (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Horario semanal base del recurso, en minutos desde medianoche. Varias
-- filas por día permiten turnos partidos.
CREATE TABLE resource_schedule (
  id            CHAR(36) NOT NULL,
  resource_id   CHAR(36) NOT NULL,
  weekday       TINYINT UNSIGNED  NOT NULL,
  start_minute  SMALLINT UNSIGNED NOT NULL,
  end_minute    SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_schedule_resource_weekday_start (resource_id, weekday, start_minute),
  CONSTRAINT fk_schedule_resource FOREIGN KEY (resource_id) REFERENCES resource (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Servicios del negocio. La duración determina el paso de la disponibilidad.
CREATE TABLE service (
  id                CHAR(36)      NOT NULL,
  business_id       CHAR(36)      NOT NULL,
  name              VARCHAR(120)  NOT NULL,
  duration_minutes  SMALLINT UNSIGNED NOT NULL,
  price             DECIMAL(10,2) NULL,
  archived_at       DATETIME(3)   NULL,
  created_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_service_business_name (business_id, name),
  KEY ix_service_business_archived (business_id, archived_at),
  CONSTRAINT fk_service_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Qué recursos ofrecen cada servicio (N:M).
CREATE TABLE resource_service (
  resource_id  CHAR(36) NOT NULL,
  service_id   CHAR(36) NOT NULL,
  PRIMARY KEY (resource_id, service_id),
  KEY ix_resource_service_service (service_id),
  CONSTRAINT fk_rs_resource FOREIGN KEY (resource_id) REFERENCES resource (id) ON DELETE CASCADE,
  CONSTRAINT fk_rs_service  FOREIGN KEY (service_id)  REFERENCES service (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- Reservas
-- ---------------------------------------------------------------------------

-- starts_at/ends_at guardan la hora LOCAL del negocio codificada como UTC
-- (ver src/api/common/time/calendar-day.ts). ends_at se materializa al
-- reservar con la duración del servicio en ese momento.
--
-- El solape se valida en transacción, no con UNIQUE: MySQL no tiene índices
-- parciales y uno sobre (resource_id, starts_at) impediría reutilizar el
-- hueco de una reserva cancelada.
CREATE TABLE booking (
  id                CHAR(36)     NOT NULL,
  business_id       CHAR(36)     NOT NULL,
  resource_id       CHAR(36)     NOT NULL,
  service_id        CHAR(36)     NOT NULL,
  client_id         CHAR(36)     NOT NULL,
  starts_at         DATETIME(0)  NOT NULL,
  ends_at           DATETIME(0)  NOT NULL,
  status            ENUM('PENDING','CONFIRMED','CANCELLED','COMPLETED','NO_SHOW') NOT NULL DEFAULT 'PENDING',
  party_size        SMALLINT UNSIGNED NULL,
  notes             VARCHAR(500) NULL,
  reminder_sent_at  DATETIME(3)  NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_booking_business_starts (business_id, starts_at),
  KEY ix_booking_resource_starts (resource_id, starts_at),
  KEY ix_booking_client_starts (client_id, starts_at),
  KEY ix_booking_status_starts (status, starts_at),
  CONSTRAINT fk_booking_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT,
  CONSTRAINT fk_booking_resource FOREIGN KEY (resource_id) REFERENCES resource (id) ON DELETE RESTRICT,
  CONSTRAINT fk_booking_service  FOREIGN KEY (service_id)  REFERENCES service (id)  ON DELETE RESTRICT,
  CONSTRAINT fk_booking_client   FOREIGN KEY (client_id)   REFERENCES client (id)   ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
