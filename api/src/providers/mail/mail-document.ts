export interface MailDocument {
  /** Va en el <title>; algunos clientes lo usan al abrir el correo aparte. */
  title: string;
  /** Línea de vista previa en la bandeja, antes de abrir. */
  preheader: string;
  /** La tarjeta del correo: tablas con estilos en línea. */
  body: string;
}

/**
 * Envuelve el cuerpo de un correo en un documento HTML completo.
 *
 * Lo que aporta frente a soltar la tabla a secas, y que es justo lo que
 * decide si el correo se lee bien en el teléfono:
 *
 *   - `viewport`: sin él, el móvil renderiza a 980px y luego encoge, así que
 *     el texto sale diminuto.
 *   - preheader: el primer texto del cuerpo es lo que la bandeja enseña como
 *     resumen; sin uno escrito a mano, sale "Hola Fulano, tu reserva...".
 *   - media query a 600px: amplía los botones a todo el ancho (un botón de
 *     26px de padding es difícil de acertar con el pulgar) y recorta los
 *     márgenes laterales, que en una pantalla de 360px se comen el contenido.
 *   - `color-scheme`: evita que el modo oscuro de iOS invierta los colores a
 *     medias y deje texto gris sobre fondo casi negro.
 *
 * Las reglas de la media query se declaran con `!important` porque pisan
 * estilos en línea, que es lo que el resto del correo usa para sobrevivir a
 * los clientes que borran el <style> (Gmail con cuentas no-Google, Outlook
 * web antiguo). Si se borra, queda el diseño fluido de las tablas: estrecho
 * pero legible.
 */
export function renderMailDocument({
  title,
  preheader,
  body,
}: MailDocument): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${title}</title>
<style>
  body { margin:0; padding:0; width:100%; background-color:#f3f4f6; -webkit-text-size-adjust:100%; }
  table { border-collapse:collapse; }
  @media only screen and (max-width:600px) {
    .sc-outer { padding:14px 8px !important; }
    .sc-pad { padding-left:20px !important; padding-right:20px !important; }
    .sc-title { font-size:20px !important; }
    .sc-hero { font-size:26px !important; }
    .sc-btn { display:block !important; width:100% !important; margin:0 0 10px 0 !important; box-sizing:border-box; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;">
<div style="display:none;font-size:0;line-height:0;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${preheader}&#8203;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;</div>
${body}
</body>
</html>`;
}
