import {
  renderMailDocument,
  type SendMailInput,
} from '../../../providers/mail';

const INK = '#14284b';
const MUTED = '#727e93';
const ACCENT = '#1d4ed8';
const CODE_BG = '#eef2ff';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface OtpMailContext {
  to: string;
  name: string;
  businessName: string;
  code: string;
  ttlMinutes: number;
  /** El dueño de un negocio, o un cliente dentro de uno. */
  audience: 'OWNER' | 'CLIENT';
  /** Entrar (o terminar de registrarse), o confirmar un correo nuevo. */
  purpose: 'SIGN_IN' | 'VERIFY_EMAIL';
}

/**
 * El correo que lleva el código: el mismo que antes llevaba el enlace de
 * verificación, con el código en grande en lugar del botón.
 */
export function buildOtpMail(context: OtpMailContext): SendMailInput {
  // Al cliente le escribe su negocio; al dueño, la plataforma.
  const sender =
    context.audience === 'OWNER' ? 'Smart Calendar' : context.businessName;
  const title =
    context.purpose === 'SIGN_IN' ? 'Tu código para entrar' : 'Confirma tu correo';
  const where =
    context.audience === 'OWNER'
      ? `${context.businessName} en Smart Calendar`
      : context.businessName;
  const intro =
    context.purpose === 'SIGN_IN'
      ? `este es tu código para entrar a ${where}. Vale ${context.ttlMinutes} minutos.`
      : `escribe este código en tu perfil para confirmar tu correo y recibir los avisos de tus citas en ${context.businessName}. Vale ${context.ttlMinutes} minutos.`;
  const ignore =
    context.purpose === 'SIGN_IN'
      ? 'Si no fuiste tú, ignora este correo: sin el código nadie puede entrar con tu correo.'
      : 'Si no cambiaste tu correo, ignora este mensaje: no te volveremos a escribir.';

  return {
    to: context.to,
    subject: `${context.code} es tu código · ${sender}`,
    text: [
      title,
      '',
      `Hola ${context.name}, ${intro}`,
      '',
      context.code,
      '',
      'Cópialo y pégalo en la app. No lo compartas con nadie.',
      ignore,
      '',
      sender,
    ].join('\n'),
    // Tablas y estilos en línea, como el resto de correos: es lo único que
    // Gmail, Outlook y los clientes de móvil pintan igual.
    html: renderMailDocument({
      title: `${title} · ${sender}`,
      preheader: `Tu código es ${context.code}. Vale ${context.ttlMinutes} minutos.`,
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
            <p style="margin:0 0 18px 0;color:${INK};font-size:15px;font-weight:700;letter-spacing:0.3px;">${escapeHtml(sender)}</p>
            <h1 class="sc-title" style="margin:0 0 8px 0;color:${INK};font-size:23px;line-height:1.3;font-weight:700;">${title}</h1>
            <p style="margin:0 0 24px 0;color:${MUTED};font-size:15px;line-height:1.55;">Hola ${escapeHtml(context.name)}, ${escapeHtml(intro)}</p>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" align="center" style="padding:0 32px 12px 32px;">
            <!-- De una pieza y sin espacios: al copiarlo se pega tal cual. user-select:all lo selecciona entero al tocarlo. -->
            <div style="display:inline-block;padding:16px 24px;border-radius:12px;background-color:${CODE_BG};color:${INK};font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:6px;-webkit-user-select:all;user-select:all;">${escapeHtml(context.code)}</div>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" align="center" style="padding:0 32px 24px 32px;">
            <p style="margin:0;color:${MUTED};font-size:13px;line-height:1.55;">Cópialo y pégalo en la app. No lo compartas con nadie.</p>
          </td>
        </tr>
        <tr>
          <td class="sc-pad" style="padding:0 32px 28px 32px;">
            <p style="margin:0;color:${MUTED};font-size:13px;line-height:1.55;">${escapeHtml(ignore)}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`,
    }),
  };
}
