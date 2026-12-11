# 12_table_zones — zonas de las mesas con horario propio opcional

Fecha: 2026-11-03.

Un restaurante agrupa sus mesas en zonas (terraza, primer piso...) que crea
al vuelo desde la ficha de la mesa. Una zona puede abrir a otra hora que el
restaurante; si no tiene horario, sigue el del restaurante. Ningún
restaurante nuevo trae zonas, y una mesa nueva no tiene zona.

## Columns (business)

| Column | Type | Notes |
|---|---|---|
| opens_minute | SMALLINT UNSIGNED NULL | apertura del restaurante, en minutos desde medianoche; null = sin horario todavía |
| closes_minute | SMALLINT UNSIGNED NULL | cierre del restaurante |
| open_weekdays | TINYINT UNSIGNED NULL | días que abre: bit 0 = domingo ... bit 6 = sábado |

## Columns (table_zone)

| Column | Type | Notes |
|---|---|---|
| id | CHAR(36) | |
| business_id | CHAR(36) | tenant |
| name | VARCHAR(60) | único por negocio (sin distinguir mayúsculas ni acentos) |
| opens_minute | SMALLINT UNSIGNED NULL | null en las tres columnas = sigue el horario del restaurante |
| closes_minute | SMALLINT UNSIGNED NULL | |
| open_weekdays | TINYINT UNSIGNED NULL | misma máscara que en `business` |

## Columns (resource)

| Column | Type | Notes |
|---|---|---|
| zone_id | CHAR(36) NULL | zona de la mesa; borrar la zona la deja en null |

## Indexes

- `uq_table_zone_business_name (business_id, name)`
- `ix_resource_zone (zone_id)`

## Data Flow

1. El horario de cada mesa sigue copiado en `resource_schedule`: la
   disponibilidad no cambia. Se reescribe en todas las mesas activas cada
   vez que cambia el horario del restaurante, el de una zona, la zona de una
   mesa, se borra una zona o se crea una mesa: la de su zona si la zona tiene
   horario, si no la del restaurante.
2. `GET /business/opening-hours` lee ya de `business`, no de las mesas.
3. Al migrar, el horario del restaurante se toma de la mesa activa más
   antigua con horario, y la ubicación escrita a mano en cada mesa
   (`resource.description`) se convierte en su zona, sin horario propio.
4. Eliminar un negocio borra sus zonas después de sus mesas.
