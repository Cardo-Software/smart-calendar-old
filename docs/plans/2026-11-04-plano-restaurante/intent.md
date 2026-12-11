# Intent — plano del restaurante en la reserva

- **Fecha:** 2026-11-04
- **Estado:** fase 1 (API) hecha en `feat/plano-restaurante-api`; fases 2–4 pendientes
- **Requiere:** zonas de mesas (`12_table_zones`, ya en `develop`)

## North star

> "Plano del restaurante en la reserva: un editor para que el dueño acomode
> mesas y zonas, más la vista del cliente para elegir sobre el plano."

Decisiones tomadas con el usuario antes de implementar:

- **Un plano por zona.** Cada zona es su propio lienzo (pestañas); las mesas
  sin zona, o un restaurante sin zonas, usan el lienzo del negocio.
- **Primero fecha y hora, luego el plano.** El cliente ve qué mesas están
  libres a la hora que eligió.
- **La web edita, la app solo muestra.** Editor completo en el panel web; en
  la app el dueño ve el plano y el cliente reserva sobre él.
- **Mesas y elementos fijos.** Barra, puerta, ventana, cocina, baños, pared,
  planta y texto libre, para que el cliente se ubique.

## Why

Hoy el cliente elige mesa en una lista ("Mesa 4 · Terraza · 4 personas") sin
saber dónde está ni si estará libre a su hora: la disponibilidad se consulta
mesa por mesa después de elegirla. Un restaurante vende también el lugar
(junto a la ventana, lejos de la cocina), y el plano permite elegirlo.

## Known scope

### Estado al definir (rama `develop`, commit `42814ed`)

- Mesas = `resource` con `kind = 'TABLE'`, `capacity` y `zone_id` opcional.
- Zonas = `table_zone` con horario propio opcional.
- Flujo de reserva (`web/.../booking-steps.ts`):
  comensales → servicio → mesa (lista filtrada por `capacity >= comensales`)
  → fecha/hora → confirmar.
- Disponibilidad solo por mesa:
  `GET /public/:slug/resources/:id/availability` y `.../next-available`.

### Modelo — migración `14_floor_plan`

Coordenadas en **celdas de cuadrícula** (enteros), no en píxeles: el plano se
pinta en SVG con `viewBox = cols × rows` y se adapta solo a cualquier
pantalla. Una celda equivale más o menos a 50 cm.

`business` y `table_zone` (tamaño del lienzo):

| Column | Type | Notes |
|---|---|---|
| plan_cols | TINYINT UNSIGNED NULL | ancho en celdas; null = sin plano todavía (por defecto 20 al abrir el editor) |
| plan_rows | TINYINT UNSIGNED NULL | alto en celdas (por defecto 14) |

`resource` (solo mesas):

| Column | Type | Notes |
|---|---|---|
| plan_x, plan_y | TINYINT UNSIGNED NULL | esquina superior izquierda; null = mesa sin colocar |
| plan_w, plan_h | TINYINT UNSIGNED NULL | tamaño en celdas (1–6) |
| plan_rotation | SMALLINT UNSIGNED NULL | 0, 90, 180, 270 |
| plan_shape | ENUM('ROUND','SQUARE','RECT') NULL | |

`floor_element` (nueva, lo fijo que no se reserva):

| Column | Type | Notes |
|---|---|---|
| id | CHAR(36) | |
| business_id | CHAR(36) | tenant |
| zone_id | CHAR(36) NULL | null = lienzo del negocio; borrar la zona borra sus elementos (CASCADE) |
| kind | ENUM('WALL','DOOR','WINDOW','BAR','KITCHEN','RESTROOM','PLANT','LABEL') | |
| label | VARCHAR(40) NULL | texto de `LABEL`, o nombre opcional del resto |
| x, y, w, h, rotation | igual que en las mesas | |

Reglas:

- Cambiar la zona de una mesa, o borrar su zona, pone `plan_*` en null: sus
  coordenadas eran de otro lienzo. Vuelve a la bandeja de "sin colocar".
- Archivar una mesa la saca del plano (pone sus `plan_*` en null).
- Ningún restaurante trae plano: sin mesas colocadas, todo sigue como hoy.

### API

Panel (dueño, JWT de negocio):

- `GET /floor-plans`: todos los lienzos (el del negocio con id
  `main` y uno por zona), cada uno con sus mesas (colocadas o no) y sus
  elementos.
- `PUT /floor-plans/:planId` (`main` o id de zona): reemplaza el
  lienzo completo en una transacción: tamaño, posición de las mesas que se
  mandan (las que no vienen quedan sin colocar) y elementos. Se valida que
  todo quede dentro del lienzo, que las mesas no se encimen entre sí y que
  cada mesa sea de esa zona. Errores con código string:
  `FLOOR_PLAN_OUT_OF_BOUNDS`, `FLOOR_PLAN_TABLES_OVERLAP`,
  `FLOOR_PLAN_TABLE_NOT_IN_PLAN` (de otra zona, archivada o repetida) y
  `FLOOR_PLAN_LABEL_REQUIRED` (un texto vacío). Un `planId` que no es `main`
  ni una zona del negocio responde 404 `TABLE_ZONE_NOT_FOUND`.

Público (`/public/:slug`):

- `GET table-slots?date&serviceId&partySize`: horas del día en las que hay
  al menos una mesa libre que alcanza para el grupo. Une el resultado de
  `slot-calculator.ts` en las mesas que sirven, sin tocar el cálculo.
- `GET floor-plan?date&time&serviceId&partySize`: los lienzos con alguna
  mesa colocada, cada mesa con su estado (`FREE`, `UNAVAILABLE` o
  `TOO_SMALL`) y aparte `unplaced`, las mesas activas fuera del plano. No se
  expone quién reservó.
- `GET /public/:slug` trae `hasFloorPlan`: true si hay alguna mesa colocada.
- La reserva se sigue creando con `POST` y `resourceId`, como hoy. Si
  alguien ocupó la mesa entre ver el plano y confirmar, el conflicto que ya
  existe hace volver al plano recargado.

### Editor del dueño (web)

- Entrada desde Mesas del panel: "Plano del restaurante".
- Pestañas por lienzo. Bandeja lateral con las mesas sin colocar de esa zona
  y una paleta de elementos fijos.
- Arrastrar con ajuste a la cuadrícula, rotar, cambiar tamaño, duplicar y
  quitar del plano. Selección con teclado (flechas mueven una celda, `R`
  rota, `Supr` quita del plano).
- "Nueva mesa" desde el editor: usa el alta de mesas que ya existe (nombre
  siguiente, capacidad según la forma) y la deja seleccionada en el lienzo.
- Si dos mesas se enciman se marcan en rojo y no se puede guardar.
- **Guardar** explícito por lienzo; si se sale con cambios sin guardar, se
  pregunta antes.
- Hecho a mano: SVG y eventos de puntero, sin librería de lienzo.

### Vista del cliente

- Nuevo orden de pasos para restaurante con plano:
  comensales → (servicio) → fecha/hora → **plano** → confirmar.
  `bookingSteps` recibe `hasFloorPlan`; sin plano queda el orden de hoy.
- Fecha/hora usa `table-slots`; el plano usa `floor-plan` con la hora elegida.
- Mesas libres en el color de la marca, ocupadas y chicas en gris y sin
  poder tocarse. Al tocar una libre se ve su nombre y capacidad.
- **"Elige por mí"**: la libre más chica que alcanza para el grupo, y si hay
  empate la primera por nombre.
- Una ficha o enlace que ya fija la mesa (`lockedResourceId`) sigue como
  hoy: sin plano, con las horas de esa mesa.
- Cambiar fecha u hora después de elegir mesa la libera si ya no está libre
  (mismo aviso de "perderías tu elección" que ya existe).

### App móvil (Ionic)

- Cliente: el mismo paso de plano (solo tocar, sin editar), con el lienzo al
  ancho de la pantalla y desplazamiento horizontal si es muy grande.
- Dueño: vista del plano en solo lectura desde Mesas, con aviso de que se
  edita en la web.

### Fases (una rama y un MR cada una)

1. **API**: migración `14_floor_plan` + su `.md`, entidades, los cuatro
   endpoints, reglas de zona y archivo, y specs. La migración se aplica en
   el servidor antes del merge.
2. **Editor web**.
3. **Reserva web sobre el plano**: pasos, `table-slots`, `floor-plan`,
   "Elige por mí".
4. **App móvil**: paso de plano del cliente y vista del dueño.

### Explícitamente FUERA

- Editar el plano desde la app móvil.
- Vista operativa del día sobre el plano (quién está sentado dónde, juntar
  mesas, cambiar a un cliente de mesa).
- Formas libres o paredes en diagonal: todo va alineado a la cuadrícula.
- Precio o reglas distintas por mesa o zona.
- Límite de mesa demasiado grande para el grupo (una pareja en una mesa de
  8): se queda la regla de hoy, `capacity >= comensales`.

## Architect notes

- La geometría vive en `resource`, no en una tabla aparte: una mesa está en un
  solo lugar y así viaja en las consultas que ya existen sin otro JOIN.
- `table-slots` y `floor-plan` reutilizan `slot-calculator.ts` mesa por mesa;
  para un restaurante con decenas de mesas basta. Si pesa, se agrupa la
  consulta de reservas del día en una sola.
- El componente SVG del plano (lienzo, mesa, elemento) se escribe una vez para
  la vista del cliente y el editor lo envuelve con la interacción. En la app
  se copia el de solo lectura, porque web y mobile no comparten código.
- Un lienzo de otro negocio o una zona ajena responde **404**, como el resto.
