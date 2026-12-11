import {
  renderMailDocument,
  type SendMailInput,
} from '../../../providers/mail';

const INK = '#14284b';
const MUTED = '#727e93';
const ACCENT = '#1d4ed8';
const SENDER = 'Smart Calendar';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface MailCard {
  title: string;
  preheader: string;
  /** Párrafos ya escritos en texto plano; se escapan aquí. */
  paragraphs: string[];
  button?: { label: string; url: string };
  footnote: string;
}

/** La misma tarjeta que el resto de correos de la plataforma. */
function renderCard(card: MailCard): string {
  const paragraphs = card.paragraphs
    .map(
      (text, index) =>
        `<p style="margin:0 0 ${index === card.paragraphs.length - 1 ? 24 : 12}px 0;color:${MUTED};font-size:15px;line-height:1.55;">${escapeHtml(text)}</p>`,
    )
    .join('\n            ');
  const button = card.button
    ? `
        <tr>
          <td class="sc-pad" align="center" style="padding:0 32px 24px 32px;">
            <a class="sc-btn" href="${escapeHtml(card.button.url)}" style="display:inline-block;padding:13px 26px;text-align:center;border-radius:10px;background-color:${ACCENT};color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">${escapeHtml(card.button.label)}</a>
          </td>
        </tr>`
    : '';

  return renderMailDocument({
    title: `${card.title} · ${SENDER}`,
    preheader: card.preheader,
    body: `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sc-outer" style="background-color:#f3f4f6;padding:24px 12px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(20,40,75,0.08);">
        <tr>
          <td style="height:5px;background-color:${ACCENT};font-size:0;line-height:0;">&nbsp;</td>
        </tr>
        <tr>
          <td class="sc-pad" style="padding:28px 32px 8px 32px;">
            <p style="margin:0 0 18px 0;color:${INK};font-size:15px;font-weight:700;letter-spacing:0.3px;">${SENDER}</p>
            <h1 class="sc-title" style="margin:0 0 8px 0;color:${INK};font-size:23px;line-height:1.3;font-weight:700;">${escapeHtml(card.title)}</h1>
            ${paragraphs}
          </td>
        </tr>${button}
        <tr>
          <td class="sc-pad" style="padding:0 32px 28px 32px;">
            <p style="margin:0;color:${MUTED};font-size:13px;line-height:1.55;">${escapeHtml(card.footnote)}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`,
  });
}

export interface EmailChangeConfirmMailContext {
  /** El correo nuevo: sólo quien lo controla puede abrir el enlace. */
  to: string;
  name: string;
  businessName: string;
  confirmUrl: string;
  ttlHours: number;
}

/** Al correo nuevo: el enlace que hace el cambio. */
export function buildEmailChangeConfirmMail(
  context: EmailChangeConfirmMailContext,
): SendMailInput {
  const title = 'Confirma tu nuevo correo';
  const intro = `Hola ${context.name}, pediste usar este correo para entrar a ${context.businessName} en Smart Calendar. Confírmalo y desde entonces iniciarás sesión con él. El enlace vale ${context.ttlHours} horas.`;
  const footnote =
    'Si no lo pediste tú, ignora este correo: sin abrir el enlace la cuenta sigue con su correo de siempre.';

  return {
    to: context.to,
    subject: `${title} · ${SENDER}`,
    text: [
      title,
      '',
      intro,
      '',
      context.confirmUrl,
      '',
      footnote,
      '',
      SENDER,
    ].join('\n'),
    // Tablas y estilos en línea, como el resto de correos: es lo único que
    // Gmail, Outlook y los clientes de móvil pintan igual.
    html: renderCard({
      title,
      preheader: `Un clic y tu cuenta usa este correo. El enlace vale ${context.ttlHours} horas.`,
      paragraphs: [intro],
      button: { label: 'Confirmar mi nuevo correo', url: context.confirmUrl },
      footnote,
    }),
  };
}

export interface EmailChangedNoticeMailContext {
  /** El correo anterior: avisa a quien lo tenía de que la cuenta se movió. */
  to: string;
  name: string;
  businessName: string;
  newEmail: string;
}

/** Al correo anterior, ya hecho el cambio: si no fue su dueño, que lo sepa. */
export function buildEmailChangedNoticeMail(
  context: EmailChangedNoticeMailContext,
): SendMailInput {
  const title = 'Tu correo de acceso cambió';
  const intro = `Hola ${context.name}, la cuenta de ${context.businessName} en Smart Calendar ahora inicia sesión con ${context.newEmail}. Este correo ya no sirve para entrar.`;
  const footnote =
    'Si no fuiste tú, alguien más conoce tu contraseña: contacta a Smart Calendar cuanto antes para recuperar tu cuenta.';

  return {
    to: context.to,
    subject: `${title} · ${SENDER}`,
    text: [title, '', intro, '', footnote, '', SENDER].join('\n'),
    html: renderCard({
      title,
      preheader: `Ahora inicias sesión con ${context.newEmail}.`,
      paragraphs: [intro],
      footnote,
    }),
  };
}
