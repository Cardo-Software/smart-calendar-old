-- 12_table_zones.sql — zonas de las mesas (terraza, primer piso...) con
-- horario propio opcional. Forward-only.
-- Documentación: schema/12_table_zones.md

-- Horario del restaurante en el negocio. Hasta ahora sólo vivía copiado en
-- cada mesa; con zonas que abren a otra hora hace falta un original.
-- open_weekdays es una máscara: bit 0 = domingo ... bit 6 = sábado.
ALTER TABLE business
  ADD COLUMN opens_minute SMALLINT UNSIGNED NULL AFTER reminder_hours_before,
  ADD COLUMN closes_minute SMALLINT UNSIGNED NULL AFTER opens_minute,
  ADD COLUMN open_weekdays TINYINT UNSIGNED NULL AFTER closes_minute;

-- Zona de las mesas. Sin horario (las tres columnas en null) sigue el del
-- restaurante; con horario, sus mesas abren cuando abre ella.
CREATE TABLE table_zone (
  id             CHAR(36)    NOT NULL,
  business_id    CHAR(36)    NOT NULL,
  name           VARCHAR(60) NOT NULL,
  opens_minute   SMALLINT UNSIGNED NULL,
  closes_minute  SMALLINT UNSIGNED NULL,
  open_weekdays  TINYINT UNSIGNED  NULL,
  created_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_table_zone_business_name (business_id, name),
  CONSTRAINT fk_table_zone_business FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Borrar una zona deja sus mesas sin zona, no las borra.
ALTER TABLE resource
  ADD COLUMN zone_id CHAR(36) NULL AFTER description,
  ADD KEY ix_resource_zone (zone_id),
  ADD CONSTRAINT fk_resource_zone FOREIGN KEY (zone_id) REFERENCES table_zone (id) ON DELETE SET NULL;

-- El horario que ya tenían las mesas pasa al negocio: el de la mesa activa
-- más antigua con horario, de su primera apertura a su último cierre (lo
-- mismo que mostraba GET /business/opening-hours).
UPDATE business b
  JOIN (
    SELECT business_id,
           MIN(start_minute) AS opens_minute,
           MAX(end_minute) AS closes_minute,
           BIT_OR(1 << weekday) AS open_weekdays
      FROM (
        SELECT r.business_id, s.weekday, s.start_minute, s.end_minute,
               DENSE_RANK() OVER (PARTITION BY r.business_id ORDER BY r.created_at, r.id) AS table_rank
          FROM resource_schedule s
          JOIN resource r ON r.id = s.resource_id
         WHERE r.kind = 'TABLE' AND r.archived_at IS NULL
      ) ranked
     WHERE table_rank = 1
     GROUP BY business_id
  ) hours ON hours.business_id = b.id
   SET b.opens_minute = hours.opens_minute,
       b.closes_minute = hours.closes_minute,
       b.open_weekdays = hours.open_weekdays;

-- La ubicación escrita a mano en cada mesa pasa a ser su zona, para no
-- perderla. Textos iguales (sin importar mayúsculas ni acentos) comparten
-- zona. Ninguna de estas zonas trae horario propio.
INSERT INTO table_zone (id, business_id, name)
SELECT UUID(), business_id, MIN(LEFT(TRIM(description), 60))
  FROM resource
 WHERE kind = 'TABLE' AND archived_at IS NULL
   AND description IS NOT NULL AND TRIM(description) <> ''
 GROUP BY business_id, LEFT(TRIM(description), 60);

UPDATE resource r
  JOIN table_zone z
    ON z.business_id = r.business_id
   AND z.name = LEFT(TRIM(r.description), 60)
   SET r.zone_id = z.id,
       r.description = NULL
 WHERE r.kind = 'TABLE';
