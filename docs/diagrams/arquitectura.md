# Arquitectura del sistema

Smart Calendar es un SaaS multi-negocio: una sola API y una sola base de datos
sirven a todos los negocios, separados por `business_id` en cada fila
([ADR 0002](../memory/decisions/0002-row-level-tenancy.md)). Hay dos clientes
—la web y la app— que hablan con la misma API bajo `/api`.

```mermaid
flowchart TB
  owner(["Dueño / personal<br/>OWNER · STAFF"])
  client(["Cliente del negocio"])

  subgraph front["Clientes"]
    direction LR
    web["Web<br/>Angular 21 · PrimeNG · Tailwind<br/><i>web/</i>"]
    mobile["App móvil<br/>Ionic 8 · Angular · Capacitor<br/><i>mobile/</i>"]
  end

  owner --> web & mobile
  client --> web & mobile

  subgraph api["API · NestJS 11 sobre Fastify 5 · <i>api/</i>"]
    direction TB
    gateway["Prefijo global /api<br/>CORS · guards JWT y de rol · filtro de errores"]

    subgraph modules["Módulos HTTP · <i>api/src/api</i>"]
      direction LR
      auth["<b>Cuentas</b><br/>/auth<br/>alta del negocio, login,<br/>refresh, recuperar"]
      panel["<b>Panel del negocio</b> · OWNER / STAFF<br/>/business · /resources · /services<br/>/clients · /bookings · /dashboard"]
      public["<b>Página pública</b> · sin sesión<br/>/public/:slug<br/>escaparate, disponibilidad, portafolio"]
      me["<b>Portal del cliente</b> · CLIENT<br/>/public/:slug/auth · /me<br/>registro, perfil y citas"]
      action["<b>Enlaces del correo</b><br/>/bookings/action<br/>responde HTML"]
    end

    availability[["availability<br/>cálculo de huecos libres"]]
    cron[["Recordatorios<br/>cron cada 10 min"]]
    providers[["providers · los usan todos los módulos<br/>database · jwt · password · mail · clock · logger"]]

    gateway --> auth & panel & public & me & action
    panel & public & me --> availability
    availability --> providers
    cron --> providers
  end

  web & mobile -- "HTTPS /api · JWT" --> gateway

  db[("MySQL 8 · TypeORM<br/>esquema en <i>api/database/*.sql</i>")]
  smtp["SMTP · nodemailer<br/>recordatorios con enlace a /bookings/action"]

  providers --> db
  providers --> smtp
```

## Cómo leerlo

- **Dos mundos en los clientes.** La cuenta del negocio entra al panel
  (`/admin` en la app); el cliente entra por la página de su negocio
  (`/n/:slug`). Cada cliente pertenece a un solo negocio
  ([ADR 0003](../memory/decisions/0003-per-business-client-accounts.md)).
- **Autenticación.** JWT propio con par access/refresh; todo token lleva el
  `businessId`. El login del dueño va por `/auth` y el del cliente por
  `/public/:slug/auth`.
- **Lo público no pide sesión.** El escaparate, la disponibilidad y el
  portafolio de `/public/:slug` se consultan sin token; la cuenta se pide al
  confirmar la reserva.
- **Recordatorios.** Un cron (`@nestjs/schedule`, `SCHEDULER_ENABLED`) busca
  cada 10 minutos las citas próximas y envía el correo. Sus botones llevan a
  `/bookings/action`, que responde HTML porque lo abre un navegador y cambia la
  reserva sólo por `POST`.
- **Correo.** Sin credenciales `SMTP_*` el envío sólo se registra en el log.

## En desarrollo

| Pieza | Dónde |
|---|---|
| API | `http://localhost:3000/api` |
| Web | `ng serve` en `:4200`, llama directo a `:3000` (CORS habilitado) |
| App | `serve:architect` en `:4300`, proxy de `/api` a `:3000` (`mobile/proxy.conf.json`) |
| Base de datos | MySQL, esquema `reservar_citas`, usuario `citas` |
