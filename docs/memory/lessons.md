# Lessons

Bugs, gotchas y enfoques descartados. Append-only.

- 2026-09-14 — `allowPublicKeyRetrieval` es una opción del driver `mariadb`
  (lo usaba Prisma), NO de `mysql2`: pasarla en `extra` produce el aviso
  "Ignoring invalid configuration option". mysql2 negocia
  `caching_sha2_password` solo.
- 2026-09-14 — MySQL no tiene índices parciales: el solape de reservas se
  valida en transacción, no con UNIQUE (un UNIQUE impediría reutilizar el
  hueco de una reserva cancelada).
- 2026-09-14 — El horario semanal se guarda en minutos desde medianoche, no
  como TIME: una plantilla sin fecha no debe pasar por conversiones de zona
  horaria.
- 2026-09-14 — "Pasadas" se filtra por `ends_at < now`, no por `starts_at`:
  una reserva en curso no es pasada.
- 2026-09-14 — `@nestjs/typeorm` 12 y `@nestjs/config` 12 son ESM puro. Con
  ts-jest (CommonJS) los specs sólo cargan si jest corre con
  `node --experimental-vm-modules` (es lo que hace `npm test`; `npx jest` a
  secas falla con "Must use import to load ES Module"). Además
  `@nestjs/typeorm` se mapea a `src/testing/nestjs-typeorm.shim.ts` en
  `jest.moduleNameMapper`: los specs construyen los servicios a mano.
- 2026-09-14 — `tsx` no emite metadata de decoradores: un script que arranque
  el contexto de Nest debe compilarse con `nest build` y correr desde `dist/`
  (`src/jobs/run-reminders.ts` → `npm run job:reminders`).
- 2026-09-14 — Fastify rechaza un body vacío con `Content-Type:
  application/json` (400). Los PATCH sin cuerpo (`/bookings/:id/confirm`) se
  envían sin esa cabecera.
- 2026-09-14 — Un store `providedIn: 'root'` que cachea datos de un tenant
  sobrevive al logout en la misma pestaña: al entrar con otro negocio se
  mostraban los barberos del anterior como "mesas". Toda caché de tenant en
  `web/src/app/data/**` debe recordar el `business.id` de la sesión para el
  que se cargó y vaciarse cuando cambie (ver `CatalogStore` y su spec).
- 2026-09-14 — El builder `@angular/build:unit-test` no acepta
  `fileReplacements`: el reemplazo de `environment.ts` para tests vive en una
  configuración `build:test` y el target `test` la usa vía `buildTarget`.
  Además vitest trata `*.test.ts` como suite, así que el environment de
  pruebas se llama `environment.testing.ts`.
- 2026-09-15 — El cron de recordatorios marcaba `reminder_sent_at` y contaba
  "enviados" aunque `MailService.send()` devolviera `false` (el correo sin
  configurar): el log decía que salían y nadie recibía nada, y al configurarlo
  ya no se reintentaban. Regla: una notificación sólo se da por resuelta
  cuando el transporte confirma; si no, se deja para la siguiente vuelta.
  `npm run mail:test -- correo` comprueba el envío sin esperar al cron.
- 2026-09-17 — Un GET que cambia estado (confirmar/cancelar desde el enlace
  del correo) lo disparan solos los escáneres de enlaces de Outlook/Gmail y
  los antivirus. Todo enlace de correo debe aterrizar en una página que
  pregunte y hacer el cambio con POST (`booking-action.controller.ts`).
  El adaptador Fastify de Nest 11 ya registra el parser de
  `application/x-www-form-urlencoded`: añadir `@fastify/formbody` rompe el
  arranque con FST_ERR_CTP_ALREADY_PRESENT.
- 2026-09-17 — "Enlazar" automáticamente una cuenta nueva a una ficha
  existente por un dato público (teléfono) es una toma de cuenta: quien
  conozca el número hereda el historial. Cualquier vinculación exige
  verificar el canal; mientras no exista, el teléfono repetido se rechaza.
- 2026-09-17 — pino-http registra `req.headers` completo: sin `redact`, cada
  línea de log lleva el Bearer de la petición.
- 2026-09-18 — En el web, `new Date()` y `Intl.DateTimeFormat` sin `timeZone`
  hablan en la zona del navegador, no en la del negocio: el dueño en Mazatlán
  veía el reloj y el "hoy" de su local de CDMX una hora atrás. Todo "ahora"
  del front pasa por `nowIn(tz)` / `today(tz)` (`common/dates.ts`) y los
  formateadores llevan `timeZone: business.timezone`. La lista de zonas vive
  en `core/domain/business/timezones.ts` (con Mazatlán, Chihuahua,
  Hermosillo…).
- 2026-09-29 — `db:migrate` sólo compara el número de versión con
  `schema_migrations`, no el nombre. `03_client_phone_optional` se aplicó en
  la BD local y luego se retiró del código (7acf30d); una migración nueva
  numerada 03 se habría saltado en silencio en esa BD, dejando la entidad con
  una columna que no existe. Un número usado, aunque se retire la migración,
  no se reutiliza.
- 2026-10-07 — Al unificar en develop se quedó el backend de
  feature/web-frontend y se retiró el que sólo vivía en feature/mobile: el
  código de 6 cifras para la contraseña, el correo de petición de reseña y su
  baja, el refresco en vivo por SSE y la comida dentro del tramo. Con ello se
  retiraron sus migraciones 04 a 08, que siguen aplicadas en las BD donde se
  corrieron. **Los números 03 a 08 están quemados: la siguiente migración es
  la 09.** En esas BD quedan columnas que ninguna entidad lee (inofensivas) y
  los días partidos que la 07 juntó en un tramo con descanso: hay que volver a
  partirlos en dos tramos, o el backend ofrece la hora de comida.
- 2026-10-07 — El correo de contraseña lleva un enlace a
  `APP_PUBLIC_URL/restablecer?token=…`, que abre la web. La app del teléfono
  tiene la misma pantalla en la misma ruta, pero sólo la abre un enlace si se
  configuran deep links; mientras tanto, el cambio se hace en el navegador.
- 2026-10-07 — mobile trajo el backend **copiando** `api/` de web-frontend
  (f09dd1b), no con un merge. Sin historia común, el merge en develop marcó
  como conflicto cada archivo que las dos tocaron, aunque el contenido fuera
  igual. Y al revés, git fusionó **sin avisar** un cambio de la web vieja de
  mobile dentro de la web nueva porque el archivo tenía la misma ruta
  (`web/src/app/data/clients/clients.service.ts` recibió un `delete()` contra
  una ruta inexistente). Para traer código de otra rama: merge o cherry-pick,
  nunca copiar carpetas; y tras un merge entre ramas que divergieron, comparar
  cada carpeta con la rama que manda (`git diff <rama> -- <carpeta>`).
- 2026-10-02 — El SDK de Resend **no lanza** cuando la API rechaza el correo:
  devuelve `{ data: null, error }`. Un `await resend.emails.send(...)` dentro
  de un `try` parece haber funcionado y marcaría como enviado un correo que
  nunca salió (dominio sin verificar, cuota agotada). Hay que comprobar
  `error` siempre; el `catch` sólo cubre fallos de red.
- 2026-10-02 — Un correo sin `<meta name="viewport">` lo renderiza el móvil a
  980px y luego lo encoge: el texto sale ilegible aunque la tabla sea fluida.
  Todo correo pasa por `renderMailDocument` (`providers/mail`), que además
  añade el preheader (lo que la bandeja enseña sin abrir) y la media query que
  pone los botones a ancho completo por debajo de 600px.
- 2026-10-07 — La 09 ya está usada (`09_review_requests`, que recupera lo de
  04, 06 y 08 para el correo de reseña): **la siguiente migración es la 10**.
  La 09 mira cada columna antes de agregarla porque en las BD que corrieron
  04 y 06 ya existen; cualquier migración que recupere algo de 03–08 tiene
  que hacer lo mismo.
- 2026-10-07 — La 09 (`09_review_requests`, el correo de reseña) se retiró el
  mismo día en que se aplicó: la reseña se pide dentro de la app, como en la
  web. **La 09 también está quemada: la siguiente migración sigue siendo la
  10.** En las BD donde corrió quedan columnas que ninguna entidad lee
  (`booking.review_requested_at`, `business.review_request*`,
  `client.review_emails_opt_out_at`): inofensivas, como las de 04–08.
- 2026-10-09 — **La siguiente migración es la 11**: la 10
  (`10_auth_hardening`) añade el correo verificado de `account` y la tabla
  `auth_session`.
- 2026-10-09 — Los tests del API se corren con `npm test`, nunca con `npx
  jest` a secas: `@nestjs/jwt` y `@nestjs/schedule` son ESM puros y sólo
  cargan con `node --experimental-vm-modules` (lo pone el script). Con `npx
  jest` 15 suites fallan al cargar y parece que la red de tests está rota.
- 2026-10-09 — `mobile/` no tiene Prettier instalado ni configurado: `npx
  prettier` baja una versión cualquiera y reformatea con otro estilo (comillas
  dobles en SCSS, bloques `@if` sin sangría). En mobile se formatea a mano
  siguiendo `.editorconfig` y se valida con `npx architect app:lint`.
- 2026-10-23 — **La siguiente migración es la 12**: la 11
  (`11_client_email_and_deletion`) añade a `client` el correo confirmado y
  `deleted_at`.
- 2026-10-23 — Con `MAIL_FROM` en `onboarding@resend.dev` Resend sólo
  entrega al dueño de la cuenta de Resend: a los clientes no llega nada y
  "pedir confirmación" falla. Desde fuera parecía que no había recordatorios.
  El remitente tiene que ser de un dominio verificado (`citas@pescatlan.xyz`);
  el API lo avisa en el log al arrancar.
- 2026-10-23 — En `web/`, `npx prettier --write` sobre carpetas enteras
  reescribe los finales de línea de archivos que no se tocaron (el repo usa
  `core.autocrlf`): pasarle sólo los archivos editados.
- 2026-10-23 — Un error de contraseña dentro de una sesión (perfil, borrar
  cuenta) es 422, nunca 401: con 401 las apps creen que la sesión caducó,
  refrescan, reintentan y acaban sacando al usuario.
