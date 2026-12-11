-- 15_floor_plan_name.sql — nombre del plano principal del restaurante (el de
-- las mesas sin zona), que el dueño puede cambiar. Forward-only.
-- Documentación: schema/15_floor_plan_name.md

-- Null = el nombre por defecto ("Salón principal" en el panel, "Salón" para
-- el cliente). Las zonas ya tienen su nombre en table_zone.name.
ALTER TABLE business
  ADD COLUMN plan_name VARCHAR(60) NULL AFTER plan_rows;
