-- 13_otp_login.sql — entrar y registrarse con un código de un solo uso que
-- llega por correo. La contraseña pasa a ser opcional. Forward-only.
-- Documentación: schema/13_otp_login.md

-- El dueño se da de alta con el código: la contraseña se pone después, desde
-- dentro, si la quiere.
ALTER TABLE account
  MODIFY COLUMN password_hash VARCHAR(255) NULL;

-- Hasta ahora "tiene cuenta" era "tiene contraseña". Con el código un
-- cliente puede no tener contraseña nunca: la marca pasa a ser una fecha.
ALTER TABLE client
  ADD COLUMN registered_at DATETIME(3) NULL AFTER password_hash;

UPDATE client
   SET registered_at = created_at
 WHERE password_hash IS NOT NULL AND registered_at IS NULL;

-- Un código por fila. Sólo se guarda su hash; pedir otro anula el anterior
-- (consumed_at) y cinco fallos también.
CREATE TABLE auth_otp (
  id            CHAR(36)     NOT NULL,
  business_id   CHAR(36)     NOT NULL,
  subject_kind  ENUM('ACCOUNT','CLIENT') NOT NULL,
  subject_id    CHAR(36)     NOT NULL,
  purpose       ENUM('SIGN_IN','VERIFY_EMAIL') NOT NULL,
  email         VARCHAR(255) NOT NULL,
  code_hash     CHAR(64)     NOT NULL,
  attempts      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at    DATETIME(3)  NOT NULL,
  consumed_at   DATETIME(3)  NULL,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_auth_otp_subject (subject_kind, subject_id, purpose, consumed_at),
  KEY ix_auth_otp_expires (expires_at),
  CONSTRAINT fk_auth_otp_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
