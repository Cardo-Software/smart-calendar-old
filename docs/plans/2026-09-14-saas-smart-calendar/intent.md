# Intent

- **Fecha:** 2026-09-14
- **Estado:** capturado (inmutable)

## North star

> "Quiero convertir esta app web en una SaaS para pequeños y medianos negocios
> llamada *Smart Calendar*, la cual servirá para que diferentes tipos de
> negocios como estéticas o restaurantes puedan manejar citas y reservas de
> los clientes, además que envíe recordatorios cuando la fecha sea próxima.
> Haz un diseño atractivo pero eficiente y modifica las funcionalidades según
> se requiera."

Aclaraciones obtenidas antes de implementar:

- La capa de datos **se migra a TypeORM** (se retira Prisma) para alinearse
  al documento de arquitectura del backend.
- El frontend adopta **Transloco** desde ahora (es-MX por defecto, en-US
  secundario).
- **Sin planes ni cobro**: todos los negocios tienen las mismas capacidades.
- Diseño: **soft UI limpio** (tarjetas blancas sobre lienzo gris-azulado,
  borde 1px + sombra suave, sidebar azul marino). Se retira el neumorfismo.
- La cuenta del cliente final es **separada por negocio**: el cliente se
  registra dentro de la página de cada negocio y el mismo email puede existir
  en dos negocios distintos.

## Why

El piloto actual sirve a **una sola barbería** con un administrador cargado
por seed. El usuario quiere ofrecer el mismo producto a muchos negocios de
distintos giros como servicio: cada negocio se da de alta solo, configura sus
recursos (profesionales o mesas), servicios y horarios, publica una página de
reservas propia y sus clientes reciben recordatorios automáticos.

## Known scope

### Estado verificado al capturar (commit `0ea12a4`, rama `feature/web-frontend`)

- `api/`: NestJS 11 + Fastify + **Prisma 7** (`schema.prisma` con `User`,
  `DeviceToken`, `Barbershop`, `Barber`, `BarberPortfolioItem`, `Service`,
  `AvailabilitySlot`, `Client`, `Appointment`). Casos de uso por carpeta,
  envelope `{data, meta}`, jerarquía `ServerException` con códigos string,
  guards JWT → Roles, recordatorio por email 24 h antes con enlaces firmados.
  20 specs unitarios en verde.
- `web/`: Angular 21.2 + PrimeNG 21 + Tailwind v4, estilo neumórfico azul y
  blanco, copy en español hardcodeado, doble capa `api/*.api.ts` +
  `domain/**/use-cases`. Sin Transloco, sin `environments/`.
- MySQL 8 escuchando en `localhost:3306`; `api/.env` apunta a la BD `citas`.

### Dentro del alcance

- Multi-tenant por fila (`business_id`) con el tenant en el JWT.
- Onboarding self-service de negocio (`POST /auth/signup-business`).
- Verticales: BARBERSHOP, SALON, SPA, CLINIC, RESTAURANT, OTHER, con
  vocabulario y features por tipo (portafolio en belleza, comensales y
  capacidad de mesa en restaurantes).
- Recursos (profesionales/mesas) con horario semanal y servicios ofrecidos
  (N:M); servicios por negocio con duración y precio.
- Reservas con estados PENDING → CONFIRMED → COMPLETED / NO_SHOW y
  CANCELLED; agenda día/semana; página pública por negocio `/n/:slug`;
  portal del cliente por negocio.
- Recordatorios por email configurables por negocio (activar + horas antes).
- Dashboard con KPIs del día.
- Migración completa del backend a TypeORM con migraciones SQL forward-only
  y del frontend a la arquitectura feature-sliced con Transloco.

### Explícitamente FUERA

- Planes, límites, pasarela de pago.
- Migración de datos del piloto (BD `citas`): se arranca `smart_calendar`
  limpia con seed demo.
- Notificaciones push (se retira el registro de device tokens; nunca se
  envió nada por ese canal).
- Recordatorios por SMS/WhatsApp.
- Empaquetado Lambda/`ncc`, Secrets Manager, login con Google/Firebase.
- Modo oscuro.
- Cuenta de cliente única para toda la plataforma (decisión del usuario:
  cuenta separada por negocio).

## Architect notes

- El email de las cuentas de negocio (`account`) es único global para que el
  login del dueño no necesite slug; el del cliente es único **por negocio**.
- El login/registro de clientes viaja bajo `/public/:slug/auth/*` para que el
  tenant venga en la URL y no en el body.
- Un recurso de otro negocio responde **404**, nunca 403: no revelar
  existencia.
- La disponibilidad reutiliza `slot-calculator.ts` sin cambios; la novedad es
  validar `resource_service` y `party_size <= capacity`.
- El cron de recordatorios pasa a leer la configuración por negocio con un
  JOIN; se conserva `reminder_sent_at` como idempotencia.
- El frontend deriva vocabulario y features de `business.type` con un preset
  por vertical, no con condicionales dispersos.
