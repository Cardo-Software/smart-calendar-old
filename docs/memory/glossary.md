# Glossary

- **Business (negocio)** — el tenant. Tiene `slug` público y `type`
  (vertical).
- **Vertical** — giro del negocio: BARBERSHOP, SALON, SPA, CLINIC,
  RESTAURANT, OTHER. Define vocabulario y features en la UI.
- **Account (cuenta)** — usuario que administra un negocio (OWNER o STAFF).
  Email único en toda la plataforma.
- **Client (cliente)** — ficha de un cliente **dentro de un negocio**. Puede
  tener contraseña (se registró) o no (cliente de mostrador).
- **Resource (recurso)** — lo que se reserva: un profesional (STAFF), una
  mesa (TABLE) o una sala (ROOM). Sustituye al "barbero" del piloto.
- **Service (servicio)** — oferta del negocio con duración (y precio). Un
  recurso ofrece un subconjunto de servicios.
- **Booking (reserva)** — cita o reserva de un cliente con un recurso para
  un servicio en un intervalo. Sustituye a "appointment".
- **Party size (comensales)** — número de personas en una reserva de mesa.
- **Reminder (recordatorio)** — correo previo a la reserva con enlaces de
  confirmar/cancelar, configurable por negocio.
- **Review prompt (invitación a reseñar)** — aviso dentro de la app (web y
  teléfono) que invita al cliente a calificar al negocio en Google cuando
  vuelve tras una visita, o al confirmar una cita. Usa el enlace de reseñas
  del negocio (`business.google_review_url`); sin él no se pregunta. No hay
  correo de reseña: el backend no lleva reseñas.
- **Mostrador (desk)** — operación realizada por el negocio en nombre del
  cliente (alta de cliente, reserva presencial).
- **Vista de cliente (client preview)** — el panel enseña al dueño su
  negocio como lo ve un cliente, sin salir del panel (`/admin/vista-cliente`):
  primero como quien abre el enlace y, al "iniciar sesión", como un **cliente
  de ejemplo** con sus pestañas y citas de ejemplo. Nada llega al servidor ni
  a la agenda; lo que no se hace de verdad se explica.
- **Sesión (auth session)** — un inicio de sesión en un dispositivo; fila de
  `auth_session`. Cerrarla o cambiar la contraseña deja inservible su token de
  refresco.
- **Correo verificado** — la cuenta del dueño abrió el enlace del correo de
  alta (`account.email_verified_at`); sin él no puede iniciar sesión.
