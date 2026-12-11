-- 02_booking_cancellation.sql — quién y cuándo canceló una reserva.
-- Forward-only. Documentación: schema/02_booking_cancellation.md
--
-- Sirve para aplicar la política del portal del cliente: como mucho una
-- cancelación por semana. Sin esta marca sólo sabríamos que la reserva está
-- CANCELLED, no si la canceló el cliente o el negocio ni cuándo.

ALTER TABLE booking
  ADD COLUMN cancelled_at DATETIME(3) NULL AFTER reminder_sent_at,
  ADD COLUMN cancelled_by ENUM('CLIENT','BUSINESS') NULL AFTER cancelled_at,
  ADD KEY ix_booking_client_cancelled (client_id, cancelled_by, cancelled_at);
