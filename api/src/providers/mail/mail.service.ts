import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  /** Alternativa en texto plano: los correos sólo-HTML puntúan peor en los
   *  filtros antispam. */
  text: string;
}

/**
 * Envío de correo por la API de Resend (HTTPS, no SMTP): una sola clave en el
 * .env, sin puertos ni TLS que negociar, y los bloqueos de salida al 465/587
 * que tienen muchos hostings dejan de importar.
 *
 * Sin clave (entornos locales o CI sin secretos), degrada a sólo registrar el
 * intento: nunca lanza, para que un correo no tumbe la operación de negocio
 * que lo dispara.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;
  private readonly replyTo: string | undefined;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('RESEND_API_KEY')?.trim();

    // El remitente debe ser de un dominio verificado en Resend. Sin dominio
    // propio queda el de pruebas, que sólo entrega al dueño de la cuenta.
    this.from = config.get<string>(
      'MAIL_FROM',
      'Smart Calendar <onboarding@resend.dev>',
    );
    this.replyTo = config.get<string>('MAIL_REPLY_TO');
    this.resend = apiKey ? new Resend(apiKey) : null;

    // Con el remitente de pruebas sólo llega lo que va al dueño de la cuenta
    // de Resend: a cualquier cliente lo rechaza. Se avisa al arrancar porque
    // desde fuera sólo se ve que "no llegan los correos".
    if (this.resend && /@resend\.dev>?\s*$/i.test(this.from)) {
      this.logger.warn(
        `MAIL_FROM usa el dominio de pruebas de Resend (${this.from}): sólo llegarán los correos dirigidos al dueño de la cuenta. Usa un remitente de un dominio verificado, p. ej. citas@pescatlan.xyz.`,
      );
    }
  }

  /**
   * Nunca lanza: un fallo de correo no puede tumbar la operación de la cita.
   * Devuelve si salió, para que quien lo pidió a propósito (el administrador
   * desde la agenda) pueda enterarse de que no salió.
   */
  async send(input: SendMailInput): Promise<boolean> {
    if (!this.resend) {
      this.logger.warn(
        `Resend no configurado (falta RESEND_API_KEY); se omite el correo a ${input.to}.`,
      );

      return false;
    }

    try {
      // Resend no lanza cuando la API responde con error: lo devuelve en
      // `error`, así que comprobarlo es obligatorio para no dar por enviado
      // un correo rechazado (dominio sin verificar, cuota agotada...).
      const { data, error } = await this.resend.emails.send({
        from: this.from,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: this.replyTo,
      });

      if (error) {
        this.logger.error(
          `Resend rechazó el correo a ${input.to}: [${error.name}] ${error.message}`,
        );

        return false;
      }

      this.logger.log(`Correo enviado a ${input.to} (Resend id ${data?.id}).`);

      return true;
    } catch (error) {
      // Aquí sólo caen los fallos de red o de la propia librería.
      this.logger.error(
        `No se pudo enviar el correo a ${input.to}.`,
        error instanceof Error ? error.stack : undefined,
      );

      return false;
    }
  }
}
