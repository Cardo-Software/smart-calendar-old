import { renderMailDocument } from '../../../providers/mail';
import type { BookingView } from '../dto/booking.view';

export type BookingMailEvent =
  | 'CREATED'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'RESCHEDULED'
  | 'REMINDER'
  | 'CONFIRMATION_REQUEST';

/**
 * Enlaces de acción del recordatorio. `confirm` falta cuando la reserva ya está
 * confirmada, porque volver a confirmarla no es una transición válida.
 */
export interface BookingMailActions {
  confirm?: string;
  reschedule: string;
  cancel: string;
}

export interface BookingMailContext {
  booking: BookingView;
  businessName: string;
  /** Cómo llama el negocio a su recurso: Barbero, Estilista, Mesa... */
  resourceLabel: string;
  actions?: BookingMailActions;
}

interface MailContent {
  subject: string;
  html: string;
  text: string;
}

/** Los nombres salen de la base de datos y acaban dentro del HTML. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatLongDate(day: string): string {
  // `day` es YYYY-MM-DD; se parte a mano para evitar que el constructor de
  // Date la interprete en UTC y muestre el día anterior según el huso local.
  const [year, month, date] = day.split('-').map(Number);
  const formatted = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, date));

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

interface EventCopy {
  title: string;
  intro: string;
  badge: string;
  /** Color del estado: tiñe la cinta superior y la insignia. */
  accent: string;
  accentSoft: string;
}

const EVENT_COPY: Record<BookingMailEvent, EventCopy> = {
  CREATED: {
    title: 'Recibimos tu reserva',
    intro: 'Tu reserva quedó registrada y está pendiente de confirmación.',
    badge: 'Pendiente',
    accent: '#1d4ed8',
    accentSoft: '#f4f6fd',
  },
  CONFIRMED: {
    title: 'Tu reserva está confirmada',
    intro: 'Te esperamos. Aquí están los detalles:',
    badge: 'Confirmada',
    accent: '#15803d',
    accentSoft: '#f0fdf4',
  },
  CANCELLED: {
    title: 'Tu reserva fue cancelada',
    intro:
      'Esta reserva ya no está en pie. Puedes agendar otra cuando quieras.',
    badge: 'Cancelada',
    accent: '#b91c1c',
    accentSoft: '#fef2f2',
  },
  RESCHEDULED: {
    title: 'Tu reserva cambió de horario',
    intro: 'Tomamos nota del cambio. Tu reserva queda así:',
    badge: 'Reagendada',
    accent: '#b45309',
    accentSoft: '#fffbeb',
  },
  /**
   * Lo pide el administrador desde la agenda, no el cron. Por eso no puede
   * decir "mañana": la reserva puede estar a semanas vista.
   */
  CONFIRMATION_REQUEST: {
    title: 'Confirma tu reserva',
    intro: '¿Sigue en pie? Respóndenos con un clic desde este correo.',
    badge: 'Por confirmar',
    accent: '#1d4ed8',
    accentSoft: '#f4f6fd',
  },
  REMINDER: {
    title: 'Tu reserva se acerca',
    intro: '¿Sigue en pie? Respóndenos con un clic desde este correo.',
    badge: 'Recordatorio',
    accent: '#1d4ed8',
    accentSoft: '#f4f6fd',
  },
};

export const INK = '#14284b';
export const MUTED = '#727e93';

function actionButtons(actions: BookingMailActions): string {
  // Los botones son anclas con padding, no <button>: es lo único que Gmail y
  // Outlook pintan igual.
  const button = (url: string, label: string, bg: string, color: string) => `
    <a class="sc-btn" href="${url}" style="display:inline-block;padding:13px 26px;margin:0 4px 8px 4px;border-radius:10px;background-color:${bg};color:${color};font-size:15px;font-weight:600;text-align:center;text-decoration:none;">${label}</a>`;

  return `
    <tr>
      <td class="sc-pad" align="center" style="padding:26px 32px 4px 32px;">
        ${actions.confirm ? button(actions.confirm, 'Confirmar', '#15803d', '#ffffff') : ''}
        ${button(actions.reschedule, 'Reagendar', '#f4f6fd', '#1d4ed8')}
        ${button(actions.cancel, 'Cancelar', '#fef2f2', '#b91c1c')}
      </td>
    </tr>`;
}

export function detailRow(label: string, value: string): string {
  return `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #e8eaef;color:${MUTED};font-size:14px;">${label}</td>
      <td style="padding:10px 0;border-bottom:1px solid #e8eaef;color:${INK};font-size:14px;font-weight:600;text-align:right;">${value}</td>
    </tr>`;
}

export function buildBookingMail(
  event: BookingMailEvent,
  { booking, businessName, resourceLabel, actions }: BookingMailContext,
): MailContent {
  const copy = EVENT_COPY[event];
  const when = formatLongDate(booking.date);
  const time = `${booking.startTime} – ${booking.endTime}`;
  const shop = escapeHtml(businessName);
  const client = escapeHtml(booking.client.name);
  const resource = escapeHtml(booking.resource.name);
  const label = escapeHtml(resourceLabel);
  const service = escapeHtml(booking.service.name);

  return {
    subject: `${copy.title} · ${businessName}`,
    text: [
      `${copy.title}`,
      '',
      `Hola ${booking.client.name}, ${copy.intro}`,
      '',
      `${when}`,
      `${booking.startTime} - ${booking.endTime}`,
      '',
      `Servicio: ${booking.service.name}`,
      `${resourceLabel}: ${booking.resource.name}`,
      ...(booking.partySize ? [`Personas: ${booking.partySize}`] : []),
      ...(actions
        ? [
            '',
            ...(actions.confirm ? [`Confirmar: ${actions.confirm}`] : []),
            `Reagendar: ${actions.reschedule}`,
            `Cancelar: ${actions.cancel}`,
          ]
        : []),
      '',
      businessName,
    ].join('\n'),
    // Maquetado con tablas y estilos en línea: es lo único que renderizan
    // igual Gmail, Outlook y los clientes de móvil. El envoltorio añade el
    // viewport y la media query que lo hacen legible en el teléfono.
    html: renderMailDocument({
      title: `${copy.title} · ${businessName}`,
      // Lo que se lee en la bandeja sin abrir: el dato útil es cuándo es.
      preheader: `${when}, ${time} · ${booking.service.name}`,
      body: `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sc-outer" style="background-color:#f3f4f6;padding:24px 12px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(20,40,75,0.08);">
        <tr>
          <td style="height:5px;background-color:${copy.accent};font-size:0;line-height:0;">&nbsp;</td>
        </tr>
        <tr>
          <td class="sc-pad" style="padding:28px 32px 0 32px;">
            <p style="margin:0 0 18px 0;color:${INK};font-size:15px;font-weight:700;letter-spacing:0.3px;">${shop}</p>
            <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:${copy.accentSoft};color:${copy.accent};font-size:12px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;">${copy.badge}</span>
            <h1 class="sc-title" style="margin:16px 0 8px 0;color:${INK};font-size:23px;line-height:1.3;font-weight:700;">${copy.title}</h1>
            <p style="margin:0 0 24px 0;color:${MUTED};font-size:15px;line-height:1.55;">Hola ${client}, ${copy.intro}</p>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" style="padding:0 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${copy.accentSoft};border-radius:12px;">
              <tr>
                <td align="center" style="padding:22px 20px;">
                  <p style="margin:0 0 6px 0;color:${copy.accent};font-size:15px;font-weight:600;">${when}</p>
                  <p class="sc-hero" style="margin:0;color:${INK};font-size:30px;font-weight:700;letter-spacing:-0.5px;">${time}</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" style="padding:8px 32px 0 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              ${detailRow('Servicio', service)}
              ${detailRow(label, resource)}
              ${booking.partySize ? detailRow('Personas', String(booking.partySize)) : ''}
              ${detailRow('Duración', `${booking.service.durationMinutes} min`)}
            </table>
          </td>
        </tr>
        ${actions ? actionButtons(actions) : ''}
        <tr>
          <td class="sc-pad" style="padding:26px 32px 30px 32px;">
            <p style="margin:0;color:${MUTED};font-size:13px;line-height:1.55;">
              ${
                actions
                  ? 'Si no haces nada, tu reserva sigue en pie. Estos enlaces caducan pronto.'
                  : '¿Necesitas cambiar algo? Entra a tu cuenta para reagendar o cancelar.'
              }
            </p>
          </td>
        </tr>
      </table>
      <p style="margin:18px 0 0 0;color:${MUTED};font-size:12px;">${shop}</p>
    </td>
  </tr>
</table>`.trim(),
    }),
  };
}
