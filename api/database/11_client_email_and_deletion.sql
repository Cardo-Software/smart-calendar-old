-- 11_client_email_and_deletion.sql — correo verificado de los clientes y
-- cuentas de cliente eliminadas. Forward-only.
-- Documentación: schema/11_client_email_and_deletion.md

-- El cliente confirma su correo con un enlace al registrarse o al cambiarlo.
-- Hasta entonces no se le escribe sobre sus citas: así un correo ajeno
-- escrito por error (o a propósito) no recibe avisos.
ALTER TABLE client
  ADD COLUMN email_verified_at DATETIME(3) NULL AFTER password_hash,
  ADD COLUMN email_verification_sent_at DATETIME(3) NULL AFTER email_verified_at,
  ADD COLUMN deleted_at DATETIME(3) NULL AFTER email_verification_sent_at;

-- Los correos que ya existían recibían avisos sin confirmar nada: se dan por
-- confirmados para no cortarles los recordatorios.
UPDATE client
   SET email_verified_at = created_at
 WHERE email IS NOT NULL AND email_verified_at IS NULL;
