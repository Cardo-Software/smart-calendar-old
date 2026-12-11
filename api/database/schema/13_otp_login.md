# 13_otp_login — entrar y registrarse con un código del correo

Fecha: 2026-11-03.

El enlace de verificación desaparece: el alta, el registro del cliente y la
entrada mandan un código de 6 dígitos al correo y la sesión se abre al
escribirlo. La contraseña pasa a ser opcional; quien quiera se la pone desde
dentro (Mi negocio o su perfil) y puede entrar también con ella. "Olvidé mi
contraseña" se quita: se entra con el código y se cambia dentro.

## Columns (account)

| Column | Type | Notes |
|---|---|---|
| password_hash | VARCHAR(255) NULL | antes NOT NULL. Null = el dueño sólo entra con el código |

## Columns (client)

| Column | Type | Notes |
|---|---|---|
| registered_at | DATETIME(3) NULL | cuándo entró por primera vez con su correo; desde ahí tiene cuenta. Sustituye a "tiene contraseña" como marca de cuenta. Los clientes con contraseña previos a esta migración se rellenan con `created_at` |

## Columns (auth_otp)

| Column | Type | Notes |
|---|---|---|
| id | CHAR(36) | |
| business_id | CHAR(36) | tenant; se borra en cascada con el negocio |
| subject_kind | ENUM('ACCOUNT','CLIENT') | qué tabla respalda al sujeto |
| subject_id | CHAR(36) | id de la cuenta o del cliente (sin FK: depende de `subject_kind`) |
| purpose | ENUM('SIGN_IN','VERIFY_EMAIL') | entrar (o terminar el alta), o confirmar un correo nuevo del perfil |
| email | VARCHAR(255) | el correo al que se mandó; si la persona lo cambia, el código no vale |
| code_hash | CHAR(64) | HMAC-SHA256 del código con `JWT_SECRET`; el código en claro no se guarda |
| attempts | TINYINT UNSIGNED | fallos; al quinto se anula |
| expires_at | DATETIME(3) | `OTP_TTL` después de emitirlo (10 min por defecto) |
| consumed_at | DATETIME(3) NULL | usado, sustituido por otro más nuevo o anulado por fallos |
| created_at | DATETIME(3) | |

## Indexes

| Index | Columns | Para qué |
|---|---|---|
| ix_auth_otp_subject | subject_kind, subject_id, purpose, consumed_at | el código vigente de un sujeto |
| ix_auth_otp_expires | expires_at | limpiar los caducados si algún día hace falta |

## Data Flow

1. Alta de negocio (`POST /auth/signup-business`) o registro de cliente
   (`POST /public/:slug/auth/register`): crea la cuenta/ficha sin confirmar y
   manda un código `SIGN_IN`. No abre sesión.
2. Entrar: `POST /auth/otp/request` o `POST /public/:slug/auth/otp/request`
   con el correo. Siempre `202`, exista o no; uno por minuto y persona
   (`email_verification_sent_at`) además del límite por IP.
3. `POST …/otp/verify` con correo y código: confirma el correo
   (`email_verified_at`), al cliente le pone `registered_at` si no lo tenía, y
   abre la sesión. Pedir otro código anula el anterior.
4. Con contraseña: `POST /auth/login` y `POST /public/:slug/auth/login`
   (sólo correo) siguen, para quien se puso una.
5. Poner o cambiar la contraseña: el dueño con `PUT /account/password`, el
   cliente con `PATCH /me` (`newPassword`). Si ya hay una, se pide la actual.
6. El cliente que cambia su correo en el perfil recibe un código
   `VERIFY_EMAIL` y lo confirma con `POST /me/verify-email`.
7. Cambiar el correo del dueño y borrar cuenta o negocio piden la contraseña
   sólo si la hay; los enlaces de esos correos siguen como estaban.
