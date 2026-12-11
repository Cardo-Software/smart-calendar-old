import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { ApiModule } from '../api/api.module';
import { MailService, renderMailDocument } from '../providers/mail';

/**
 * Manda un correo de prueba con la configuración de Resend del .env y termina.
 * Sirve para comprobar la clave y el remitente antes de fiarse del cron de
 * recordatorios.
 *
 *   npm run mail:test -- destino@correo.com
 */
async function main(): Promise<void> {
  const to = process.argv[2];

  if (!to) {
    throw new Error(
      'Falta el destinatario: npm run mail:test -- destino@correo.com',
    );
  }

  process.env['SCHEDULER_ENABLED'] = 'false';
  const app = await NestFactory.createApplicationContext(ApiModule, {
    logger: ['warn', 'error'],
  });

  try {
    const delivered = await app.get(MailService).send({
      to,
      subject: 'Smart Calendar: prueba de correo',
      text: 'Si lees esto, el correo de Smart Calendar está bien configurado.',
      // Con el mismo envoltorio que los correos de verdad: así esta prueba
      // también sirve para ver cómo queda en el teléfono.
      html: renderMailDocument({
        title: 'Smart Calendar: prueba de correo',
        preheader: 'La configuración de Resend funciona.',
        body: `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sc-outer" style="background-color:#f3f4f6;padding:24px 12px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;">
        <tr>
          <td class="sc-pad" style="padding:28px 32px;">
            <h1 class="sc-title" style="margin:0 0 8px 0;color:#14284b;font-size:23px;">Todo en orden</h1>
            <p style="margin:0;color:#727e93;font-size:15px;line-height:1.55;">Si lees esto, el correo de <strong>Smart Calendar</strong> está bien configurado.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`.trim(),
      }),
    });

    console.log(
      delivered
        ? `Correo de prueba enviado a ${to}.`
        : `No salió el correo a ${to}: revisa RESEND_API_KEY y MAIL_FROM en api/.env y el log de arriba.`,
    );
    process.exitCode = delivered ? 0 : 1;
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
