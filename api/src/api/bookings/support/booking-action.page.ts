/**
 * Páginas HTML del enlace del recordatorio. Todo lo que viene de la base de
 * datos (nombres) pasa por `escapeHtml`; el resto son textos fijos.
 */

const STYLE = {
  body: "margin:0;background:#f3f5f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;",
  wrap: 'max-width:440px;margin:0 auto;padding:56px 16px;',
  card: 'background:#fff;border:1px solid #e3e8f0;border-radius:16px;padding:36px 32px;text-align:center;box-shadow:0 1px 3px rgba(20,40,75,.08);',
  title: 'margin:0 0 10px;color:#14284b;font-size:21px;',
  text: 'margin:0 0 26px;color:#727e93;font-size:15px;line-height:1.55;',
  button:
    'display:inline-block;padding:13px 26px;border-radius:10px;font-size:15px;font-weight:600;text-decoration:none;border:0;cursor:pointer;font-family:inherit;',
  link: 'display:inline-block;margin-top:14px;color:#727e93;font-size:14px;',
  details:
    'margin:0 0 24px;padding:14px 16px;background:#f3f5f9;border-radius:12px;color:#14284b;font-size:15px;line-height:1.6;text-align:left;',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
</head>
<body style="${STYLE.body}">
  <div style="${STYLE.wrap}">
    <div style="${STYLE.card}">
${body}
    </div>
  </div>
</body>
</html>`;
}

function badge(ok: boolean): string {
  const accent = ok ? '#15803d' : '#b91c1c';
  const soft = ok ? '#f0fdf4' : '#fef2f2';

  return `      <div style="width:56px;height:56px;margin:0 auto 20px;border-radius:50%;background:${soft};color:${accent};font-size:28px;line-height:56px;">${ok ? '&#10003;' : '!'}</div>`;
}

/** Resultado (éxito o error) tras aplicar la acción. */
export function buildActionPage(input: {
  ok: boolean;
  title: string;
  message: string;
  /** Destino del botón: la lista de reservas del cliente en su negocio. */
  bookingsUrl: string;
}): string {
  return layout(
    input.title,
    `${badge(input.ok)}
      <h1 style="${STYLE.title}">${escapeHtml(input.title)}</h1>
      <p style="${STYLE.text}">${escapeHtml(input.message)}</p>
      <a href="${escapeHtml(input.bookingsUrl)}" style="${STYLE.button}background:#1d4ed8;color:#fff;">Ver mis reservas</a>`,
  );
}

/**
 * Pregunta antes de actuar. El botón envía un POST con el token en el
 * cuerpo: un GET nunca cambia la reserva, así los escáneres de enlaces del
 * correo (Outlook, Gmail, antivirus) no confirman ni cancelan por el cliente.
 */
export function buildActionPromptPage(input: {
  action: 'CONFIRM' | 'CANCEL';
  applicable: boolean;
  token: string;
  postUrl: string;
  bookingsUrl: string;
  businessName: string;
  date: string;
  startTime: string;
  serviceName: string;
  resourceName: string;
  status: string;
}): string {
  const confirm = input.action === 'CONFIRM';
  const title = confirm ? '¿Confirmas tu reserva?' : '¿Cancelas tu reserva?';
  const details = `      <div style="${STYLE.details}">
        <strong>${escapeHtml(input.businessName)}</strong><br>
        ${escapeHtml(input.date)} a las ${escapeHtml(input.startTime)}<br>
        ${escapeHtml(input.serviceName)} · ${escapeHtml(input.resourceName)}
      </div>`;

  if (!input.applicable) {
    const why =
      input.status === 'CANCELLED'
        ? 'Esta reserva ya está cancelada.'
        : confirm
          ? 'Esta reserva ya está confirmada. ¡Te esperamos!'
          : 'Esta reserva ya no se puede cancelar desde el enlace. Entra a tu cuenta o contacta al negocio.';

    return layout(
      title,
      `${badge(input.status !== 'CANCELLED')}
      <h1 style="${STYLE.title}">Nada que hacer</h1>
${details}
      <p style="${STYLE.text}">${escapeHtml(why)}</p>
      <a href="${escapeHtml(input.bookingsUrl)}" style="${STYLE.button}background:#1d4ed8;color:#fff;">Ver mis reservas</a>`,
    );
  }

  const color = confirm ? '#1d4ed8' : '#b91c1c';
  const label = confirm ? 'Sí, confirmar' : 'Sí, cancelar la reserva';

  return layout(
    title,
    `      <h1 style="${STYLE.title}">${escapeHtml(title)}</h1>
${details}
      <form method="post" action="${escapeHtml(input.postUrl)}">
        <input type="hidden" name="token" value="${escapeHtml(input.token)}">
        <button type="submit" style="${STYLE.button}background:${color};color:#fff;">${label}</button>
      </form>
      <a href="${escapeHtml(input.bookingsUrl)}" style="${STYLE.link}">Volver sin cambiar nada</a>`,
  );
}
