import { renderMailDocument } from '../../../providers/mail';
import type { BookingView } from '../dto/booking.view';
import {
  INK,
  MUTED,
  detailRow,
  escapeHtml,
  formatLongDate,
} from './booking-mail.templates';

/** Lo que hizo el cliente y por eso se le avisa al negocio. */
export type OwnerBookingMailEvent =
  'CLIENT_CONFIRMED' | 'CLIENT_CANCELLED' | 'CLIENT_RESCHEDULED';

export interface OwnerBookingMailContext {
  booking: BookingView;
  businessName: string;
  resourceLabel: string;
  /** La agenda del panel, para abrirla desde el correo. */
  agendaUrl: string;
}

interface OwnerEventCopy {
  title: (client: string) => string;
  intro: string;
  badge: string;
  accent: string;
  accentSoft: string;
}

const OWNER_EVENT_COPY: Record<OwnerBookingMailEvent, OwnerEventCopy> = {
  CLIENT_CONFIRMED: {
    title: (client) => `${client} confirmó su cita`,
    intro: 'La cita sigue en pie.',
    badge: 'Confirmada',
    accent: '#15803d',
    accentSoft: '#f0fdf4',
  },
  CLIENT_CANCELLED: {
    title: (client) => `${client} canceló su cita`,
    intro: 'El horario quedó libre en tu agenda.',
    badge: 'Cancelada',
    accent: '#b91c1c',
    accentSoft: '#fef2f2',
  },
  CLIENT_RESCHEDULED: {
    title: (client) => `${client} cambió el horario de su cita`,
    intro: 'La cita queda así:',
    badge: 'Reagendada',
    accent: '#b45309',
    accentSoft: '#fffbeb',
  },
};

/** Aviso al negocio de algo que hizo un cliente con su cita. */
export function buildOwnerBookingMail(
  event: OwnerBookingMailEvent,
  { booking, businessName, resourceLabel, agendaUrl }: OwnerBookingMailContext,
): { subject: string; html: string; text: string } {
  const copy = OWNER_EVENT_COPY[event];
  const title = copy.title(booking.client.name);
  const when = formatLongDate(booking.date);
  const time = `${booking.startTime} – ${booking.endTime}`;
  const shop = escapeHtml(businessName);

  return {
    subject: `${title} · ${businessName}`,
    text: [
      title,
      '',
      copy.intro,
      '',
      when,
      `${booking.startTime} - ${booking.endTime}`,
      '',
      `Cliente: ${booking.client.name} (${booking.client.phone})`,
      `Servicio: ${booking.service.name}`,
      `${resourceLabel}: ${booking.resource.name}`,
      ...(booking.partySize ? [`Personas: ${booking.partySize}`] : []),
      '',
      `Ver la agenda: ${agendaUrl}`,
      '',
      businessName,
    ].join('\n'),
    html: renderMailDocument({
      title: `${title} · ${businessName}`,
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
            <h1 class="sc-title" style="margin:16px 0 8px 0;color:${INK};font-size:23px;line-height:1.3;font-weight:700;">${escapeHtml(title)}</h1>
            <p style="margin:0 0 24px 0;color:${MUTED};font-size:15px;line-height:1.55;">${copy.intro}</p>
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
              ${detailRow('Cliente', escapeHtml(booking.client.name))}
              ${detailRow('Teléfono', escapeHtml(booking.client.phone))}
              ${detailRow('Servicio', escapeHtml(booking.service.name))}
              ${detailRow(escapeHtml(resourceLabel), escapeHtml(booking.resource.name))}
              ${booking.partySize ? detailRow('Personas', String(booking.partySize)) : ''}
            </table>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" align="center" style="padding:26px 32px 30px 32px;">
            <a class="sc-btn" href="${escapeHtml(agendaUrl)}" style="display:inline-block;padding:13px 26px;border-radius:10px;background-color:#1d4ed8;color:#ffffff;font-size:15px;font-weight:600;text-align:center;text-decoration:none;">Ver la agenda</a>
          </td>
        </tr>
      </table>
      <p style="margin:18px 0 0 0;color:${MUTED};font-size:12px;">Smart Calendar · avisos de ${shop}</p>
    </td>
  </tr>
</table>`.trim(),
    }),
  };
}
