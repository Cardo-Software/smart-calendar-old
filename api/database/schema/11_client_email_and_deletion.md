# 11_client_email_and_deletion — correo verificado y baja de clientes

Fecha: 2026-10-23.

## Columns (client)

| Column | Type | Notes |
|---|---|---|
| email_verified_at | DATETIME(3) NULL | cuándo el cliente abrió el enlace de su correo; null = no se le mandan avisos de citas. Los clientes con correo previos a esta migración se rellenan con `created_at` |
| email_verification_sent_at | DATETIME(3) NULL | último envío del enlace; frena el reenvío (uno por minuto) |
| deleted_at | DATETIME(3) NULL | el cliente eliminó su cuenta. La fila se queda (sus citas pasadas la referencian) pero sin datos personales |

## Data Flow

1. Registrarse con correo, o cambiarlo desde el perfil, deja
   `email_verified_at` en null y manda un enlace a
   `/n/<slug>/verificar-correo`; `POST /public/:slug/auth/verify-email` lo
   confirma. El cliente sigue dentro mientras tanto: puede reservar.
2. `BookingMailNotifier`, el recordatorio y "pedir confirmación" sólo
   escriben a un correo con `email_verified_at`.
3. Eliminar la cuenta anonimiza la fila: nombre "Cliente eliminado",
   teléfono sustituido por un marcador único, sin correo ni contraseña, y
   `deleted_at`. Sus citas futuras se cancelan y sus sesiones se revocan.
4. Eliminar un negocio borra sus filas de todas las tablas; no usa
   `deleted_at`.
