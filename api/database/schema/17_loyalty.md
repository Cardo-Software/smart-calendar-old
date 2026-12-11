# 17_loyalty — tarjeta de sellos por servicio

Fecha: 2026-11-13.

Una barbería promete "cada 5 cortes, el 6º gratis". La promoción es por
servicio: cada cliente lleva una tarjeta aparte para el corte, otra para el
perfilado de barba y otra para el corte infantil (el de su hijo, que se
reserva a su nombre).

Sólo cuenta una visita que el negocio marcó como **atendida** (`COMPLETED`):
cancelaciones y no-shows no suman, así nadie junta sellos reservando de más.

## Columns (service)

| Column | Type | Notes |
|---|---|---|
| loyalty_visits | TINYINT UNSIGNED NULL | visitas pagadas que pide la promoción (2 a 20); la siguiente es gratis. NULL = sin promoción |
| loyalty_since | DATETIME(0) NULL | hora de pared del negocio en que se activó por primera vez; sólo cuentan las visitas con `starts_at` desde aquí. Apagar la promoción no la borra |

## Columns (booking)

| Column | Type | Notes |
|---|---|---|
| loyalty_reward | TINYINT(1) | 1 = esta cita es la gratis. Las analíticas la cuentan en $0 |

Índice nuevo `ix_booking_client_service_starts (client_id, service_id,
starts_at)`: la tarjeta se calcula con las citas de un cliente en un
servicio.

## Data Flow

El avance de la tarjeta no se guarda: se calcula con las citas del cliente en
el servicio desde `loyalty_since` (`api/src/api/loyalty/support`).

- `pagadas` = atendidas sin premio; `canjeadas` = atendidas con premio;
  `apartadas` = pendientes o confirmadas con premio.
- `perdidas`: la gratis tiene **dos oportunidades**. Si el cliente la cancela
  o no llega, le queda una más; si vuelve a fallar, la pierde. Se cuenta en
  orden cronológico: atender una gratis reinicia la cuenta para la
  siguiente. Si la cancela el negocio (`cancelled_by = BUSINESS`) no cuenta
  como fallo.
- `ganadas` = ⌊pagadas / loyalty_visits⌋;
  `disponibles` = ganadas − canjeadas − apartadas − perdidas (mínimo 0).

Tras cada escritura de una reserva (crear, cambiar de estado, reagendar) se
"liquida" la tarjeta de ese cliente y servicio: mientras haya premios
disponibles, la cita activa más próxima sin premio pasa a ser la gratis. Así:

1. El cliente con 5 visitas reserva la 6ª: sale gratis al crearla.
2. Si ya tenía la 6ª reservada cuando se atendió la 5ª, esa cita pasa a
   gratis al marcar la 5ª.
3. Si la cita gratis se cancela o el cliente no llega por primera vez, el
   premio pasa a su siguiente cita de ese servicio, o a la próxima que
   reserve, con aviso de "última oportunidad". A la segunda, se pierde.

Una cita que ya salió gratis no deja de serlo aunque el negocio apague la
promoción o suba el número de visitas: lo prometido se respeta.

Endpoints: `GET /me/loyalty` (las tarjetas del cliente) y
`GET /clients/:clientId/loyalty` (las de un cliente, para el negocio).
