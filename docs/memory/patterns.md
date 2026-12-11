# Patterns

Patrones reutilizables con evidencia `file:line`. Append-only.

- 2026-09-14 — **Puerto/adapter de lectura transversal**: contrato abstracto
  `XxxAdapterApi extends IAdapter<Q, R>` + implementación con
  `@InjectRepository` + `index.ts` que exporta el `Provider`; el módulo de
  dominio lo registra y exporta el token. Evidencia:
  `api/src/domain/smart_calendar/adapters/account/get-by-email/`,
  `api/src/domain/smart_calendar/modules/account-adapters.module.ts`.
- 2026-09-14 — **Escritura multi-tabla**: `dataSource.transaction(async (manager) => …)`
  con un solo `EntityManager`; el chequeo de solape va dentro de la misma
  transacción. Evidencia:
  `api/src/api/bookings/services/create-booking/create-booking.service.ts`.
- 2026-09-14 — **Disponibilidad**: horario semanal − reservas vivas → huecos →
  horas de inicio cada `durationMinutes`. Funciones puras en
  `api/src/api/availability/support/slot-calculator.ts`.
- 2026-09-14 — **Recordatorios idempotentes**: `reminder_sent_at IS NULL` +
  ventana por negocio (`reminder_hours_before`) en un solo JOIN; se marca
  enviado aunque el cliente no tenga email. Evidencia:
  `api/src/domain/smart_calendar/adapters/reminders/`.
- 2026-09-14 — **Web store de signals**: `_x = signal(...)`, `x = _x.asReadonly()`,
  `computed()` para derivados, persistencia en `sessionStorage` desde el
  inicializador de campo. Evidencia: `web/src/app/data/auth/auth.store.ts`.
- 2026-09-14 — **Web borrador de reserva**: lo que elige un invitado se guarda
  en `sessionStorage` y se restaura tras login/registro. Evidencia:
  `web/src/app/data/bookings/pending-booking.store.ts`.

## Políticas del portal del cliente

Los topes que sólo aplican al cliente (reservas activas, cancelaciones por
semana) viven como funciones puras en
`api/src/api/bookings/support/client-booking-policy.ts` (con spec) y las
aplica `BookingWriter` dentro de la transacción, que es donde cuenta. El caso
de uso sólo decide si el actor es el cliente (`clientLimits`, `cancelledBy`):
el mostrador nunca queda limitado.
- 2026-09-30 — **Vista de cliente en el panel**: las mismas pantallas del
  cliente (no una copia) cuelgan de `/admin/vista-cliente` con su propio
  `ion-router-outlet` debajo de una barra fija. `BusinessContextService`
  sabe si está en vista (`enterPreview`) y `url()` construye las rutas con
  esa base, así que las pantallas navegan sin saberlo. Lo que escribiría o
  sacaría del panel pasa por `ClientPreviewService.intercepts(mensaje)`, que
  en vista lo explica y devuelve `true`. La sesión del cliente se simula:
  `isClientHere` pasa a ser la del cliente de ejemplo, y un interceptor (el
  primero de la cadena) responde `/me` desde `ClientPreviewSandbox`, en
  memoria y con citas armadas desde el escaparate real. Evidencia:
  `mobile/src/app/features/client-preview/`,
  `mobile/src/app/core/services/client-preview.service.ts`,
  `mobile/src/app/core/services/client-preview-sandbox.service.ts`,
  `mobile/src/app/core/interceptors/client-preview.interceptor.ts`.
- 2026-10-07 — **Los enlaces del correo son rutas de la web**: el backend arma
  `APP_PUBLIC_URL` + la ruta de la web (`/restablecer`, `/n/<slug>/restablecer`,
  `/n/<slug>/mis-reservas`), así que la app del teléfono tiene que resolver
  esas mismas rutas aunque sus pantallas vivan en otra parte: `mis-reservas`
  redirige a `tabs/citas`. Sin sesión, `clientGuard` manda al login con
  `?volver=<url>` y `PendingBookingService.nextUrlAfterAuth(volver)` regresa
  ahí, sólo a pestañas del propio negocio. Evidencia: `mobile/src/app/app.routes.ts`,
  `mobile/src/app/core/guards/auth.guard.ts`.
- 2026-10-07 — **Refresco en vivo (SSE), en las dos apps**:
  `GET /public/:slug/events` avisa del tema que cambió (`profile`,
  `resources`, `services`, `bookings`), nunca de datos; quien escucha vuelve
  a pedirlos por las rutas de siempre. Publican `@NotifyClients(<tema>)` en
  las rutas del panel (interceptor global, sólo si la respuesta fue bien) y
  `BookingWriter` tras confirmar la transacción, que cubre mostrador, cliente
  y enlace del correo. Las dos apps comparten una conexión por slug, agrupan
  ráfagas y, tras reconectar, dan todo por cambiado. En la app,
  `LiveUpdatesService.changes()` (el negocio que se mira) y `panelChanges()`
  (el de la sesión), con recargas `{ silent: true }`. En la web,
  `BusinessChangesService.changes(slug, ...temas)`: `PublicShell` refresca
  el negocio (`PublicBusinessStore.refresh()`), y "Mis reservas", la agenda y
  el inicio recargan en silencio (`silentErrorContext`: sin toast si falla).
  Evidencia: `api/src/providers/business-changes/`,
  `mobile/src/app/core/services/live-updates.service.ts`,
  `web/src/app/data/public/business-changes.service.ts`.
- 2026-10-07 — **La reseña se pide dentro de la app, como en la web**: no
  hay correo de reseña. Cuando el cliente vuelve a su negocio, el contenedor
  de pestañas (en la web, `PublicShell`) busca una vez por sesión su visita
  más reciente CONFIRMED/COMPLETED que terminó hace 5 min a 7 días y no se
  ha preguntado, y abre la invitación a calificar en Google; cerrarla la
  apunta en el teléfono y no vuelve a salir. Al confirmar una cita también
  se invita ("¡Gracias por confirmar!"). Sin enlace de Google, no se
  pregunta. En la app se salta además lo ya calificado con estrellas en
  "Mis citas". Evidencia: `mobile/src/app/core/booking/review-prompt.service.ts`,
  `web/src/app/data/bookings/review-prompt.store.ts`.
- 2026-10-23 — **Color por giro también en la web**, como en la app: el
  `VerticalThemeService` de `web/src/app/core/theme/` pone
  `<html data-vertical="…">` (en `/n/<slug>` el giro del negocio cargado en
  `PublicBusinessStore` si es el de la URL; en `/admin` el de la sesión; en lo
  demás nada) y `styles.css` redefine `--p-primary-50…950` por giro. El 600 es
  el color del giro, el mismo que `$vertical-brands` de
  `mobile/src/theme/_verticals.scss`; PrimeNG saca de la escala el color del
  botón, el hover, el resaltado y el anillo de foco, así que nada más cambia.
  OTHER y las páginas sin negocio quedan en el azul de `BrandPreset`.
  Un color nuevo de giro se cambia en los dos sitios.
- 2026-10-09 — **Sesiones revocables** (`auth_session`, migración 10): cada
  login, registro de cliente o correo verificado abre una fila con
  `SessionService.start()`; los dos tokens llevan su id (`sid`) y el de
  refresco además el id del token vigente (`jti`). `POST /auth/refresh` rota
  el `jti` (`SessionService.rotate`) y un `jti` viejo fuera de 30 s de gracia
  revoca la sesión entera (robo). `POST /auth/logout` (con el refresh token,
  `@Public`) la cierra; restablecer la contraseña cierra todas y cambiarla
  desde el perfil todas menos la actual (`actor.sessionId`). El token de
  acceso no consulta la tabla: vale hasta caducar. Las dos apps llaman a
  `logout` al cerrar sesión sin esperar respuesta. Evidencia:
  `api/src/api/authentication/sessions/session.service.ts`.
- 2026-10-09 — **El alta del negocio no abre sesión**: manda un enlace a
  `/verificar-correo?token=` (JWT `email-verification`, 24 h) y
  `POST /auth/verify-email` confirma y abre la primera sesión. Sin confirmar,
  el login responde `403 EMAIL_NOT_VERIFIED` (sólo tras validar la
  contraseña) y las dos apps enseñan "Revisa tu correo" con "Reenviar
  correo" (`POST /auth/resend-verification`, siempre 202, uno por minuto y
  cuenta). Restablecer la contraseña también confirma el correo: así el dueño
  real recupera una cuenta que otro dio de alta con su correo. Evidencia:
  `api/src/api/authentication/services/verify-email/`,
  `web/src/app/ui/shared/organisms/check-email-notice.ts`,
  `mobile/src/app/features/auth/components/check-email-notice.component.ts`.
- 2026-10-23 — **Correos de las citas**: al cliente (creada, confirmada,
  cancelada, reagendada, recordatorio, pedir confirmación) sólo si su correo
  está confirmado (`client.email_verified_at`); al dueño (`OwnerMailNotifier`)
  cuando el cliente confirma, cancela o reagenda, desde la app o con el
  enlace del correo, nunca por lo que hace el propio panel.
- 2026-10-23 — **Eliminar cuenta en dos pasos**: contraseña en la app
  (`DeleteAccountDialog` en la web, `DeleteAccountAlertComponent` en el
  teléfono) y enlace del correo que borra con un botón, no al abrirse. El
  cliente se anonimiza (`ClientEraser`); el negocio se borra entero
  (`BusinessEraser`). Evidencia: `api/src/api/account-deletion/`.
- 2026-10-23 — **Reserva: primero el servicio, luego con quién**, en la web
  (`booking-steps.ts`) y en el teléfono (`booking.page.ts`,
  `new-appointment.component.ts`). Si sólo uno ofrece el servicio se elige
  solo y la flecha vuelve al servicio.
