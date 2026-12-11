-- 10_auth_hardening.sql — correo verificado de las cuentas y sesiones revocables.
-- Forward-only. Documentación: schema/10_auth_hardening.md
--
-- Los números 03 a 09 están quemados (se aplicaron en algunas bases y luego
-- salieron del repo): por eso esta es la 10.

-- Una cuenta sin correo verificado no puede iniciar sesión: así nadie da de
-- alta un negocio con un correo ajeno y hace que la plataforma le escriba.
ALTER TABLE account
  ADD COLUMN email_verified_at DATETIME(3) NULL AFTER role,
  ADD COLUMN email_verification_sent_at DATETIME(3) NULL AFTER email_verified_at;

-- Las cuentas que ya existían entraban sin verificar nada: se dan por
-- verificadas para no dejar fuera a nadie que ya usa la app.
UPDATE account SET email_verified_at = created_at WHERE email_verified_at IS NULL;

-- Una fila por inicio de sesión (dispositivo). El token de refresco lleva su
-- id y el del token vigente; revocar la fila o rotar el token invalida los
-- refrescos anteriores.
CREATE TABLE auth_session (
  id                 CHAR(36)     NOT NULL,
  business_id        CHAR(36)     NOT NULL,
  subject_kind       ENUM('ACCOUNT','CLIENT') NOT NULL,
  subject_id         CHAR(36)     NOT NULL,
  token_id           CHAR(36)     NOT NULL,
  previous_token_id  CHAR(36)     NULL,
  rotated_at         DATETIME(3)  NULL,
  expires_at         DATETIME(3)  NOT NULL,
  revoked_at         DATETIME(3)  NULL,
  created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_auth_session_subject (subject_kind, subject_id, revoked_at),
  KEY ix_auth_session_expires (expires_at),
  CONSTRAINT fk_auth_session_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
