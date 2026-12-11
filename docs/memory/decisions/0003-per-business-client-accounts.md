# ADR 0003: Cuentas de cliente separadas por negocio

- **Status:** accepted
- **Date:** 2026-09-14
- **Deciders:** usuario (marco)
- **Supersedes:** —
- **Related:** [intent](../../plans/2026-09-14-saas-smart-calendar/intent.md)

## Context
Un cliente final puede reservar en varios negocios. Había que decidir si su
cuenta es de plataforma (una para todos) o de cada negocio.

## Decision
La cuenta del cliente pertenece al negocio: la tabla `client` lleva
`business_id`, `password_hash` opcional y unicidad de `phone` y `email`
**por negocio**. El registro y el login del cliente viven en
`/public/:slug/auth/*`. Las cuentas de administración (`account`) sí son
globales (email único en la plataforma) para que el dueño entre en `/login`
sin indicar negocio.

## Alternatives considered
- Cuenta de plataforma con ficha por negocio: mejor experiencia para el
  cliente que usa varios negocios, pero más complejidad (dos identidades por
  persona). Descartada por el usuario.

## Consequences
- (+) Modelo simple: `client` es a la vez ficha y credencial; un cliente de
  mostrador se convierte en cuenta con sólo asignarle contraseña.
- (-) El mismo humano tiene una cuenta por negocio. Aceptado.

## Verification
UNIQUE `(business_id, phone)` y `(business_id, email)` en
`api/database/01_init.sql`; el spec de `register-client` cubre el enlace con
una ficha de mostrador existente.
