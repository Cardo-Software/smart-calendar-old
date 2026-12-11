-- 14_floor_plan.sql — plano del restaurante: dónde está cada mesa y lo fijo
-- que no se reserva (barra, puerta...). Forward-only.
-- Documentación: schema/14_floor_plan.md

-- Tamaño del lienzo, en celdas. El del negocio es el de las mesas sin zona;
-- cada zona tiene el suyo. Null = el dueño todavía no abrió ese plano.
ALTER TABLE business
  ADD COLUMN plan_cols TINYINT UNSIGNED NULL AFTER open_weekdays,
  ADD COLUMN plan_rows TINYINT UNSIGNED NULL AFTER plan_cols;

ALTER TABLE table_zone
  ADD COLUMN plan_cols TINYINT UNSIGNED NULL AFTER open_weekdays,
  ADD COLUMN plan_rows TINYINT UNSIGNED NULL AFTER plan_cols;

-- Lugar de la mesa en el lienzo de su zona. plan_x en null = sin colocar
-- (las seis columnas van juntas). plan_w y plan_h son lo que ocupa ya
-- girada; plan_rotation sólo orienta el dibujo.
ALTER TABLE resource
  ADD COLUMN plan_x        TINYINT UNSIGNED  NULL AFTER zone_id,
  ADD COLUMN plan_y        TINYINT UNSIGNED  NULL AFTER plan_x,
  ADD COLUMN plan_w        TINYINT UNSIGNED  NULL AFTER plan_y,
  ADD COLUMN plan_h        TINYINT UNSIGNED  NULL AFTER plan_w,
  ADD COLUMN plan_rotation SMALLINT UNSIGNED NULL AFTER plan_h,
  ADD COLUMN plan_shape    ENUM('ROUND','SQUARE','RECT') NULL AFTER plan_rotation;

-- Lo fijo del local. zone_id null = lienzo del negocio; borrar la zona se
-- lleva sus elementos.
CREATE TABLE floor_element (
  id           CHAR(36)     NOT NULL,
  business_id  CHAR(36)     NOT NULL,
  zone_id      CHAR(36)     NULL,
  kind         ENUM('WALL','DOOR','WINDOW','BAR','KITCHEN','RESTROOM','PLANT','LABEL') NOT NULL,
  label        VARCHAR(40)  NULL,
  x            TINYINT UNSIGNED  NOT NULL,
  y            TINYINT UNSIGNED  NOT NULL,
  w            TINYINT UNSIGNED  NOT NULL,
  h            TINYINT UNSIGNED  NOT NULL,
  rotation     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_floor_element_business_zone (business_id, zone_id),
  CONSTRAINT fk_floor_element_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT,
  CONSTRAINT fk_floor_element_zone FOREIGN KEY (zone_id) REFERENCES table_zone (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
