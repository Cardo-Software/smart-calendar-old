# 15_floor_plan_name — nombre del plano principal

Fecha: 2026-11-04.

El plano de las mesas sin zona (`main`) se mostraba como "Sin zona", que
suena a error y no a un lugar del local. El dueño le pone el nombre que use
en su restaurante ("Salón", "Comedor", "Planta baja"…). Las zonas ya se
llamaban como quisiera el dueño; ahora también se renombran desde el plano.

## Columns (business)

| Column    | Type             | Notes                                                                      |
| --------- | ---------------- | -------------------------------------------------------------------------- |
| plan_name | VARCHAR(60) NULL | nombre del plano principal; null = el nombre por defecto que pone el front |

## Data Flow

1. `PATCH /floor-plans/:planId` con `{ name }`: en `main` guarda
   `business.plan_name` (null vuelve al nombre por defecto); en una zona
   cambia `table_zone.name`, con la misma regla de nombre único que el resto.
2. `GET /floor-plans` y `GET /public/:slug/floor-plan` devuelven ese nombre
   en el lienzo `main`.
