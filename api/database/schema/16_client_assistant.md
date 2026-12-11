# 16_client_assistant — asistente de reservas del cliente

Fecha: 2026-11-09.

El cliente con cuenta en un negocio le escribe al asistente (Claude) en la
página pública: pregunta por el negocio (horario, servicios, precios,
dirección) o pide una reserva en lenguaje natural. El asistente consulta la
disponibilidad real y, si todo cuadra, propone la reserva; el cliente la
confirma con un botón, que usa `POST /me/bookings` como el formulario.

Tope: **2 preguntas al mes por cliente** (`MONTHLY_ASSISTANT_MESSAGES`).
Confirmar la propuesta no cuenta.

## Columns (client_assistant_message)

| Column | Type | Notes |
|---|---|---|
| id | CHAR(36) | |
| business_id | CHAR(36) | tenant |
| client_id | CHAR(36) | CASCADE al borrar el cliente |
| period | CHAR(7) | mes de la pregunta (`YYYY-MM`) en la zona del negocio: el tope cuenta por aquí |
| question | VARCHAR(500) | lo que escribió el cliente |
| reply | TEXT NULL | la respuesta; null mientras el asistente contesta |
| proposal | JSON NULL | la reserva que propuso, si propuso una |
| created_at | DATETIME(3) | |

## Data Flow

1. `GET /me/assistant`: la conversación del mes y cuántas preguntas quedan.
2. `POST /me/assistant` con `{ text }`: bloquea la fila del cliente, cuenta
   las del mes y, si queda cupo, inserta la pregunta. Luego llama a Claude
   con la conversación del mes guardada aquí (el navegador no manda
   historial, así nadie le inventa turnos al asistente). Si Claude falla, la
   fila se borra; si responde, se guarda la respuesta.
3. Borrar el negocio borra sus filas; anonimizar al cliente también.
