# Mapa de navegación de la app móvil

Las rutas salen de `mobile/src/app/app.routes.ts` y de los `*.routes.ts` de
cada feature; los guards, de `mobile/src/app/core/guards/auth.guard.ts`. La app
tiene dos mundos, los mismos que la web: el de la **cuenta del negocio** y el
del **cliente**, que entra por el enlace de su negocio.

```mermaid
flowchart TB
  start(("Abrir la app")) --> landing
  link(["Enlace del negocio<br/>lo copia el dueño en su inicio"]) --> welcome

  subgraph cuenta["Mundo de la cuenta · guestGuard"]
    landing["/<br/>Portada"]
    signup["/registrar-negocio<br/>Alta del negocio"]
    blogin["/login<br/>Entrar al panel"]
    arecover["/recuperar · /restablecer<br/>(restablecer, sin guard)"]
    landing --> signup & blogin
    blogin --> arecover
  end

  subgraph admin["/admin · adminGuard"]
    atabs{{"Pestañas del panel"}}
    dash["inicio<br/>Ocupación de hoy, lo que viene<br/>y enlace público"]
    agenda["agenda<br/>Citas por día"]
    reslist["recursos<br/>Barberos, Mesas… según el giro"]
    clist["clientes<br/>Lista"]
    biz["negocio<br/>Datos del negocio"]
    resedit["recursos/:resourceId<br/>Ficha, horario, portafolio"]
    cdetail["clientes/:clientId<br/>Ficha e historial"]
    svc["negocio/servicios<br/>Catálogo"]
    atabs --> dash & agenda & reslist & clist & biz
    reslist --> resedit
    clist --> cdetail
    biz --> svc
  end

  signup -- "cuenta creada" --> atabs
  blogin -- "OWNER / STAFF" --> atabs

  subgraph negocio["/n/:slug · businessGuard · público, fija el negocio"]
    subgraph visitante["businessGuestGuard · quien no es cliente de este negocio"]
      welcome["/n/:slug<br/>Escaparate"]
      book["reservar<br/>Asistente de reserva"]
      clogin["login"]
      creg["registro"]
      crecover["recuperar · restablecer<br/>(restablecer, sin guard)"]
      welcome --> book & clogin
      book -- "pide cuenta al confirmar" --> clogin
      clogin --> creg & crecover
    end

    subgraph tabs["/n/:slug/tabs · clientGuard · cliente de este negocio"]
      ctabs{{"Pestañas del cliente"}}
      home["inicio<br/>Próxima cita y accesos"]
      appts["citas<br/>Mis citas"]
      people["barberos<br/>Barberos, Mesas… según el giro"]
      tbook["reservar<br/>Asistente de reserva"]
      profile["perfil<br/>Mis datos"]
      portfolio["barberos/:barberId<br/>Ficha y portafolio"]
      ctabs --> home & appts & people & tbook & profile
      people --> portfolio
    end

    clogin & creg -- "entra: inicio, o reservar<br/>si dejó una reserva a medias" --> ctabs
  end
```

## Guards: quién pasa y a dónde se redirige

| Guard | Dónde | Deja pasar si… | Si no, redirige a… |
|---|---|---|---|
| `guestGuard` | `/`, `/registrar-negocio`, `/login`, `/recuperar` | no hay sesión | su inicio: `/admin/inicio` o `/n/:slug/tabs` |
| `adminGuard` | `/admin/*` | hay sesión de cuenta (OWNER o STAFF) | `/login` sin sesión; un cliente, a sus pestañas |
| `businessGuard` | `/n/:slug/*` | hay slug; siempre pasa y fija el negocio | `/` si falta el slug |
| `businessGuestGuard` | escaparate, reservar, login, registro, recuperar | no es cliente de **este** negocio | `/n/:slug/tabs` |
| `clientGuard` | `/n/:slug/tabs/*` | es cliente de **este** negocio | `/n/:slug/login` |

`/restablecer` (de la cuenta y del cliente) no lleva guard: se llega desde el
enlace del correo, haya sesión o no. Cualquier otra ruta (`**`) vuelve a `/`.

## Notas

- **El vocabulario cambia con el giro.** La ruta es siempre `barberos`, pero la
  pestaña dice Barberos, Estilistas, Terapeutas, Profesionales, Mesas o
  Recursos según el `type` del negocio (`shared/utils/business-verticals.ts`).
  Lo mismo la pestaña `recursos` del panel.
- **El color también.** `VerticalThemeService` pone `data-vertical` en `<html>`
  bajo `/n/:slug` (giro del escaparate) y bajo `/admin` (giro de la cuenta). En
  la portada y el alta queda el azul de marca.
- **Reservar sin cuenta.** El escaparate y el asistente son públicos; el
  asistente guarda lo elegido y pide entrar o registrarse sólo al confirmar.
  Tras entrar, `PendingBookingService` lleva a `tabs/reservar` para terminarla.
- **El dueño viendo su enlace.** Con sesión de cuenta, `/n/:slug` se ve como
  visitante: `businessGuestGuard` sólo manda a las pestañas al cliente de ese
  negocio.
