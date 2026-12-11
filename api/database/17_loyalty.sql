-- 17_loyalty.sql — tarjeta de sellos por servicio: cada N visitas atendidas,
-- la siguiente gratis. Forward-only. Documentación: schema/17_loyalty.md

-- La promoción vive en el servicio. loyalty_visits NULL = sin promoción.
-- loyalty_since es la hora de pared del negocio (mismo convenio que
-- booking.starts_at) en que se activó por primera vez: sólo cuentan las
-- visitas desde entonces. Apagar la promoción no la borra, así que volver a
-- encenderla conserva el avance de los clientes.
ALTER TABLE service
  ADD COLUMN loyalty_visits TINYINT UNSIGNED NULL AFTER price,
  ADD COLUMN loyalty_since DATETIME(0) NULL AFTER loyalty_visits;

-- La cita que el cliente se lleva gratis. El premio se gasta cuando esa cita
-- queda atendida; si se cancela o no llega, el premio vuelve a estar libre.
ALTER TABLE booking
  ADD COLUMN loyalty_reward TINYINT(1) NOT NULL DEFAULT 0 AFTER notes,
  ADD KEY ix_booking_client_service_starts (client_id, service_id, starts_at);
