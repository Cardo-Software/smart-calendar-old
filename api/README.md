# Smart Calendar — API

Backend del SaaS de citas y reservas para pequeños y medianos negocios
(estéticas, barberías, spas, clínicas, restaurantes). NestJS 11 sobre Fastify,
TypeORM 0.3 + MySQL 8, multi-tenant por fila.

La arquitectura y sus reglas viven en `docs/memory/` (raíz del repo):
`stack.md`, `conventions.md`, `patterns.md`, `lessons.md` y `decisions/`.
Léelos antes de tocar código.

## Arranque

```bash
cp .env.example .env         # rellena DATABASE_URL y los secretos JWT
npm install
npm run db:migrate           # crea la BD si no existe y aplica database/NN_*.sql
npm run db:seed              # dos negocios demo (estética + restaurante)
npm run start:dev            # http://localhost:3000/api
```

Cuentas demo: `demo-estetica@smartcalendar.app` y
`demo-restaurante@smartcalendar.app` (contraseña `Demo1234!`). Cliente de
ambos negocios: tel. `5512345678` / `Cliente1234!`.

## Scripts

| Script | Qué hace |
|---|---|
| `npm test` | Unitarios (jest). Usa el flag `--experimental-vm-modules`: ejecútalo siempre vía npm |
| `npm run lint` | ESLint + Prettier |
| `npm run db:migrate` | Aplica las migraciones pendientes (forward-only, tabla `schema_migrations`) |
| `npm run db:seed` | Siembra los negocios demo (idempotente) |
| `npm run job:reminders` | Una vuelta del cron de recordatorios y termina |
| `npm run mail:test -- destino@correo.com` | Manda un correo de prueba con la clave de Resend del `.env` |

## Esquema

`database/NN_*.sql` es la única fuente del esquema; cada migración tiene su
`database/schema/NN_*.md`. Nueva entidad ⇒ migración + entidad en
`src/domain/smart_calendar/entities/<tabla>/` + alta en el barrel
`entities/index.ts`.

## Endpoints (prefijo `/api`)

- `POST /auth/signup-business` · `/auth/login` · `/auth/refresh` · `/auth/forgot-password` · `/auth/reset-password`
- `POST /public/:slug/auth/register` · `/public/:slug/auth/login` · `/public/:slug/auth/forgot-password`
- `GET /public/:slug` · `/public/:slug/resources/:id/{availability,next-available,portfolio}`
- `GET /public/:slug/events` — Server-Sent Events: un evento `change` con `{ topic }` (`profile`, `resources`, `services`, `bookings`) cada vez que el negocio cambia algo que ve el cliente, y un `ping` cada 25 s. Vive en memoria: con varias instancias haría falta Redis pub/sub
- `GET|PATCH /business` — perfil, página pública y recordatorios del negocio
- `GET|PUT /business/opening-hours` — horario del restaurante; `GET|POST /table-zones`, `PATCH|DELETE /table-zones/:id` — zonas de las mesas (terraza, primer piso...) con horario propio opcional. Cada mesa guarda copia del horario que le toca (el de su zona o el del restaurante) y se reescribe al cambiar cualquiera de los dos
- `/resources`, `/services`, `/clients` (sólo lectura), `/bookings`, `/dashboard/summary`, `/analytics` — panel
- `GET /floor-plans`, `PUT|PATCH /floor-plans/:planId` — plano del restaurante; `POST /floor-plans/:planId/assistant` — un turno del asistente que diseña el plano con Claude (`claude-sonnet-5-5`) a partir de lo que describe el dueño: responde una pregunta o una propuesta que el editor muestra sin guardar. Necesita `ANTHROPIC_API_KEY`; sin ella responde `FLOOR_PLAN_ASSISTANT_UNAVAILABLE`
- `/me`, `/me/bookings` — portal del cliente
- `GET|POST /me/assistant` — asistente de reservas del cliente con Claude (`claude-sonnet-5-5`): contesta dudas del negocio y deja reservas listas para que el cliente las confirme con `POST /me/bookings`. **2 preguntas al mes por cliente** (`MONTHLY_ASSISTANT_MESSAGES`); si Claude falla, la pregunta no cuenta. La conversación se guarda en `client_assistant_message` y la API la reconstruye, el navegador sólo manda la pregunta nueva. Sin `ANTHROPIC_API_KEY` responde `BOOKING_ASSISTANT_UNAVAILABLE`
- `GET /bookings/action?token=` — página de confirmación del enlace del correo (HTML); `POST /bookings/action` aplica el cambio
## Protecciones

- Límite de peticiones por IP (`@nestjs/throttler`): 120/min global, 10/min en login, códigos, registro y alta de negocio, 30/min en refresco, 40/min en disponibilidad pública, 10/min en los asistentes con IA (plano y reservas). Responde `429` con código `TOO_MANY_REQUESTS`. Detrás de un proxy activa `TRUST_PROXY=true`.
- Los enlaces del correo nunca cambian nada con un GET: muestran la reserva y un botón que envía un POST, así los escáneres de enlaces no confirman ni cancelan por el cliente.
- Las fichas de cliente sólo nacen del registro en la página pública; el panel no crea clientes ni el registro adopta fichas existentes por teléfono.
- El log redacta `Authorization` y `Cookie`.
- Portal del cliente: máximo 2 reservas activas a la vez (`BOOKING_LIMIT_REACHED`) y 1 cancelación por semana (`CANCELLATION_LIMIT_REACHED`), contada con `booking.cancelled_by = CLIENT` (migración 02). El mostrador no tiene tope.
- Entrar con un código (migración 13): el alta de negocio (`POST /auth/signup-business`) y el registro del cliente (`POST /public/:slug/auth/register`, correo obligatorio) no abren sesión: mandan un código de 6 dígitos al correo. Para entrar, `POST /auth/otp/request` o `POST /public/:slug/auth/otp/request` (siempre `202`, uno por minuto y persona) y luego `…/otp/verify` con correo y código, que confirma el correo y abre la sesión. El código vale `OTP_TTL` (10 min), sólo se guarda su HMAC en `auth_otp`, pedir otro anula el anterior y al quinto fallo se anula. En desarrollo, si Resend no envía, el código queda en el log.
- Contraseña opcional: quien quiera se la pone desde dentro (`PUT /account/password` el dueño, `PATCH /me` con `newPassword` el cliente; si ya hay una se pide la actual) y entra también con `POST /auth/login` o `POST /public/:slug/auth/login` (sólo correo). No hay "olvidé mi contraseña": se entra con el código y se cambia dentro. Una cuenta sin confirmar que entra con contraseña recibe `403 EMAIL_NOT_VERIFIED`. La sesión dice `hasPassword` para que las apps ofrezcan "Poner" o "Cambiar".
- Correo del cliente confirmado (migración 11): cambiarlo en el perfil manda un código (`VERIFY_EMAIL`) que se confirma con `POST /me/verify-email` (reenvío con `POST /me/resend-verification`). Los correos de sus citas (confirmada, cancelada, reagendada, recordatorio, pedir confirmación) sólo van a un correo confirmado.
- Avisos al dueño: cuando un cliente confirma, cancela o reagenda (desde la app o con el enlace del correo) llega un correo a las cuentas OWNER con el correo confirmado. Lo que hace el negocio desde el panel no se le avisa.
- Cambiar el correo de acceso del dueño (distinto del `contactEmail` del negocio, que es el que ven los clientes): se pide desde Mi negocio con el correo nuevo y la contraseña si la tiene (`POST /account/email-change`) y llega un enlace al correo nuevo, `/cambiar-correo` (`POST /auth/confirm-email-change`). Hasta abrirlo la cuenta sigue con su correo; al abrirlo cambia, queda confirmado y el correo anterior recibe un aviso. Sin tabla ni migración: el correo nuevo viaja en el token firmado, que vale `EMAIL_VERIFICATION_TTL` y deja de valer si cambia la contraseña.
- Eliminar cuenta: el cliente la pide con su contraseña si la tiene (`POST /me/delete-account`); con correo confirmado recibe un enlace a `/n/<slug>/eliminar-cuenta` (`POST /public/:slug/auth/delete-account`), sin correo se borra al momento. Su ficha se anonimiza, sus citas próximas se cancelan y sus sesiones se cierran. El dueño pide borrar el negocio (`POST /business/delete-request`) y sólo se borra al abrir el enlace `/eliminar-negocio` (`POST /auth/delete-business`): se lleva clientes, citas, recursos, servicios y cuentas. Los enlaces valen `ACCOUNT_DELETION_TTL` (1 h) y dejan de valer si cambia la contraseña.
- Correo: `MAIL_FROM` debe ser de un dominio verificado en Resend. Con `onboarding@resend.dev` Resend sólo entrega al dueño de su cuenta; el API lo avisa en el log al arrancar.
- Sesiones revocables (tabla `auth_session`, migración 10): cada login es una fila y el token de refresco rota en cada uso. Reutilizar un token ya rotado (pasados 30 s de gracia) revoca la sesión. `POST /auth/logout` con el `refreshToken` la cierra; poner o cambiar la contraseña desde dentro cierra todas menos la actual. El token de acceso no consulta la tabla: tras revocar vale hasta caducar (`JWT_ACCESS_TTL`).
