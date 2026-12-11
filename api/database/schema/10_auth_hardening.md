# 10_auth_hardening — correo verificado y sesiones revocables

Fecha: 2026-10-09.

Los números 03 a 09 están quemados: se aplicaron en algunas bases y luego
salieron del repo. El runner sólo compara números, así que no importa que
falten.

## Columns (account)

| Column | Type | Notes |
|---|---|---|
| email_verified_at | DATETIME(3) NULL | cuándo el dueño abrió el enlace de verificación; null = no puede iniciar sesión. Las cuentas previas a esta migración se rellenan con `created_at` |
| email_verification_sent_at | DATETIME(3) NULL | último envío del correo de verificación; frena el reenvío (uno por minuto) |

## Columns (auth_session)

| Column | Type | Notes |
|---|---|---|
| id | CHAR(36) | id de la sesión; viaja como `sid` en el token de acceso y en el de refresco |
| business_id | CHAR(36) | tenant; se borra en cascada con el negocio |
| subject_kind | ENUM('ACCOUNT','CLIENT') | qué tabla respalda la identidad |
| subject_id | CHAR(36) | id de la cuenta o del cliente (sin FK: la tabla depende de `subject_kind`) |
| token_id | CHAR(36) | `jti` del único token de refresco vigente de la sesión |
| previous_token_id | CHAR(36) NULL | `jti` anterior; se acepta unos segundos tras rotar (dos pestañas que refrescan a la vez) |
| rotated_at | DATETIME(3) NULL | cuándo se rotó por última vez |
| expires_at | DATETIME(3) | caduca con el token de refresco; cada rotación la alarga |
| revoked_at | DATETIME(3) NULL | cerrar sesión, cambiar la contraseña o reutilizar un token viejo la rellena |

## Indexes

| Index | Columns | Uso |
|---|---|---|
| ix_auth_session_subject | (subject_kind, subject_id, revoked_at) | revocar todas las sesiones de una persona al cambiar su contraseña |
| ix_auth_session_expires | (expires_at) | purga diaria de sesiones caducadas |

## Data Flow

1. Login, registro de cliente y verificación de correo crean una fila y
   emiten tokens con `sid` (y `jti` en el de refresco).
2. `POST /auth/refresh` exige que la fila exista, no esté revocada ni
   caducada y que `jti` sea `token_id`; entonces rota `token_id`. Si llega el
   `jti` anterior dentro de la gracia, reemite con el vigente; si llega uno
   más viejo, se asume robo y se revoca la sesión.
3. `POST /auth/logout` revoca la sesión del token. Restablecer la contraseña
   revoca todas las sesiones de la persona; cambiarla desde el perfil, todas
   menos la actual.
4. El token de acceso no consulta la tabla: tras revocar, deja de servir
   cuando caduca (`JWT_ACCESS_TTL`, 15 min por defecto).
5. Un cron diario borra las filas caducadas y las revocadas hace más de 7 días.
