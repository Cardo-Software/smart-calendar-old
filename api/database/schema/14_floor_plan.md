# 14_floor_plan — plano del restaurante

Fecha: 2026-11-04.

El dueño acomoda sus mesas en un plano por zona (y uno del negocio para las
mesas sin zona) y pone lo fijo del local: barra, puerta, ventana... El
cliente elige mesa sobre ese plano. Las posiciones van en **celdas de una
cuadrícula**, no en píxeles: el front pinta un SVG con
`viewBox = plan_cols × plan_rows`. Ningún restaurante trae plano.

Plan: `docs/plans/2026-11-04-plano-restaurante/intent.md`.

## Columns (business, table_zone)

| Column | Type | Notes |
|---|---|---|
| plan_cols | TINYINT UNSIGNED NULL | ancho del lienzo en celdas; null = nunca se guardó (la API responde 20) |
| plan_rows | TINYINT UNSIGNED NULL | alto (la API responde 14) |

## Columns (resource)

| Column | Type | Notes |
|---|---|---|
| plan_x, plan_y | TINYINT UNSIGNED NULL | esquina superior izquierda; null = mesa sin colocar |
| plan_w, plan_h | TINYINT UNSIGNED NULL | lo que ocupa en el lienzo, ya girada (1–6) |
| plan_rotation | SMALLINT UNSIGNED NULL | 0, 90, 180 o 270; sólo orienta el dibujo |
| plan_shape | ENUM('ROUND','SQUARE','RECT') NULL | |

Las seis van juntas: o todas con valor o todas en null.

## Columns (floor_element)

| Column | Type | Notes |
|---|---|---|
| id | CHAR(36) | |
| business_id | CHAR(36) | tenant |
| zone_id | CHAR(36) NULL | null = lienzo del negocio; CASCADE al borrar la zona |
| kind | ENUM('WALL','DOOR','WINDOW','BAR','KITCHEN','RESTROOM','PLANT','LABEL') | |
| label | VARCHAR(40) NULL | texto del `LABEL`, nombre opcional del resto |
| x, y, w, h | TINYINT UNSIGNED | w, h de 1 a 40; paredes y ventanas pueden tener un lado en 0 (son una línea sobre la raya entre celdas, y entonces x o y puede valer cols o rows) |
| rotation | SMALLINT UNSIGNED | 0, 90, 180 o 270 |

## Indexes

- `ix_floor_element_business_zone (business_id, zone_id)`

## Data Flow

1. `PUT /floor-plans/:planId` (`main` o id de zona) reescribe el lienzo
   completo en una transacción: tamaño, mesas colocadas (las de ese lienzo
   que no vienen quedan sin colocar) y elementos (se borran y se insertan).
   Rechaza lo que se sale del lienzo y mesas encimadas entre sí.
2. Cambiar la zona de una mesa, borrar su zona o archivarla pone sus
   `plan_*` en null: sus coordenadas eran de otro lienzo.
3. La disponibilidad no cambia: `GET /public/:slug/table-slots` y
   `GET /public/:slug/floor-plan` llaman al cálculo de siempre mesa por mesa.
4. Eliminar un negocio borra sus elementos antes que sus zonas.
