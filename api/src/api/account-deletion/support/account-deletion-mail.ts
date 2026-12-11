import {
  renderMailDocument,
  type SendMailInput,
} from '../../../providers/mail';

const INK = '#14284b';
const MUTED = '#727e93';
const DANGER = '#b91c1c';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface AccountDeletionMailContext {
  to: string;
  name: string;
  businessName: string;
  confirmUrl: string;
  ttlMinutes: number;
  /** El cliente borra su cuenta; el dueño, el negocio entero. */
  audience: 'CLIENT' | 'OWNER';
}

/** El último paso de la baja: un enlace que la confirma. */
export function buildAccountDeletionMail(
  context: AccountDeletionMailContext,
): SendMailInput {
  const isOwner = context.audience === 'OWNER';
  const sender = isOwner ? 'Smart Calendar' : context.businessName;
  const title = isOwner
    ? 'Confirma que quieres eliminar tu negocio'
    : 'Confirma que quieres eliminar tu cuenta';
  const intro = isOwner
    ? `pediste eliminar ${context.businessName} de Smart Calendar. Se borrarán para siempre su página, su agenda, sus clientes, sus citas, sus servicios y tu cuenta.`
    : `pediste eliminar tu cuenta en ${context.businessName}. Se borrarán tus datos y se cancelarán tus citas próximas.`;
  const warning = `No se puede deshacer. El enlace vale ${context.ttlMinutes} minutos.`;
  const button = isOwner ? 'Eliminar mi negocio' : 'Eliminar mi cuenta';
  const ignore =
    'Si no lo pediste tú, ignora este correo y cambia tu contraseña: sin abrir el enlace no se borra nada.';

  return {
    to: context.to,
    subject: `${title} · ${sender}`,
    text: [
      title,
      '',
      `Hola ${context.name}, ${intro}`,
      warning,
      '',
      context.confirmUrl,
      '',
      ignore,
      '',
      sender,
    ].join('\n'),
    html: renderMailDocument({
      title: `${title} · ${sender}`,
      preheader: warning,
      body: `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sc-outer" style="background-color:#f3f4f6;padding:24px 12px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(20,40,75,0.08);">
        <tr>
          <td style="height:5px;background-color:${DANGER};font-size:0;line-height:0;">&nbsp;</td>
        </tr>
        <tr>
          <td class="sc-pad" style="padding:28px 32px 8px 32px;">
            <p style="margin:0 0 18px 0;color:${INK};font-size:15px;font-weight:700;letter-spacing:0.3px;">${escapeHtml(sender)}</p>
            <h1 class="sc-title" style="margin:0 0 8px 0;color:${INK};font-size:23px;line-height:1.3;font-weight:700;">${title}</h1>
            <p style="margin:0 0 12px 0;color:${MUTED};font-size:15px;line-height:1.55;">Hola ${escapeHtml(context.name)}, ${escapeHtml(intro)}</p>
            <p style="margin:0 0 24px 0;color:${DANGER};font-size:14px;font-weight:600;line-height:1.55;">${warning}</p>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" align="center" style="padding:0 32px 24px 32px;">
            <a class="sc-btn" href="${escapeHtml(context.confirmUrl)}" style="display:inline-block;padding:13px 26px;text-align:center;border-radius:10px;background-color:${DANGER};color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">${button}</a>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" style="padding:0 32px 28px 32px;">
            <p style="margin:0;color:${MUTED};font-size:13px;line-height:1.55;">${ignore}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`,
    }),
  };
}
