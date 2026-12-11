# 02_booking_cancellation — marca de cancelación en `booking`

Fecha: 2026-09-17.

## Columns (booking)

| Column | Type | Notes |
|---|---|---|
| cancelled_at | DATETIME(3) NULL | instante real (UTC) en que pasó a CANCELLED; null si nunca se canceló |
| cancelled_by | ENUM('CLIENT','BUSINESS') NULL | quién la canceló: el cliente (portal o enlace del correo) o el negocio (panel) |

## Indexes

| Index | Columns | Uso |
|---|---|---|
| ix_booking_client_cancelled | (client_id, cancelled_by, cancelled_at) | contar cancelaciones del cliente en la última semana |

## Data Flow

1. `BookingWriter.transition(..., CANCELLED)` rellena ambas columnas con el
   reloj real y el origen que le pasa el caso de uso.
2. Antes de cancelar por parte del cliente, el writer cuenta sus
   cancelaciones con `cancelled_by = 'CLIENT'` y `cancelled_at >= now - 7d`;
   si ya hay una, responde `CANCELLATION_LIMIT_REACHED`.
3. Las cancelaciones del negocio no cuentan contra el cliente.
