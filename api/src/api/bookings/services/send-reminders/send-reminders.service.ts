import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import {
  ReminderDispatchesApi,
  ReminderTargetsApi,
  type ReminderTarget,
} from '../../../../domain/smart_calendar/adapters/reminders';
import { ClockService } from '../../../../providers/clock';
import { MailService } from '../../../../providers/mail';
import {
  formatDayTime,
  minuteOfDay,
  toCalendarDay,
  wallClockAt,
} from '../../../common/time';
import type { BookingView } from '../../dto';
import { BookingActionTokenService } from '../../support/booking-action-token.service';
import { BookingMailNotifier } from '../../support/booking-mail.notifier';
import { buildBookingMail } from '../../support/booking-mail.templates';
import { resourceLabelFor } from '../../support/resource-label';

const HOUR_MS = 3600_000;

/**
 * Manda el recordatorio previo a la reserva con los enlaces para confirmar,
 * reagendar o cancelar. La ventana (`reminder_hours_before`) es de cada
 * negocio, y "ahora" se calcula en su zona horaria.
 *
 * Se apoya en `reminder_sent_at`: si el proceso estuvo caído, la siguiente
 * vuelta recupera los avisos que tocaban y ninguno se manda dos veces.
 */
@Injectable()
export class SendRemindersService {
  private readonly logger = new Logger(SendRemindersService.name);

  constructor(
    private readonly targets: ReminderTargetsApi,
    private readonly dispatches: ReminderDispatchesApi,
    private readonly mail: MailService,
    private readonly actionTokens: BookingActionTokenService,
    private readonly notifier: BookingMailNotifier,
    private readonly clock: ClockService,
  ) {}

  @Cron(CronExpression.EVERY_10_MINUTES)
  async run(): Promise<number> {
    const now = this.clock.now();
    const candidates = await this.targets.candidates(now);
    let sent = 0;
    let skipped = 0;

    for (const target of candidates) {
      const wallNow = wallClockAt(now, target.business.timezone);
      const windowEnd = new Date(
        wallNow.getTime() + target.business.reminderHoursBefore * HOUR_MS,
      );

      if (target.startsAt > windowEnd) {
        continue; // todavía no toca
      }

      // Se marca aunque ya haya empezado o el cliente no tenga un correo
      // confirmado: el recordatorio de esa reserva ya se resolvió y no debe
      // reevaluarse.
      if (
        target.startsAt <= wallNow ||
        !target.client.email ||
        !target.client.emailVerified
      ) {
        await this.dispatches.markSent(target.bookingId, now);
        continue;
      }

      // Sólo se marca cuando el correo salió de verdad: si el SMTP no está
      // configurado o falló, la reserva sigue pendiente y la siguiente vuelta
      // (o el arranque con credenciales) la reintenta.
      if (await this.send(target)) {
        await this.dispatches.markSent(target.bookingId, now);
        sent += 1;
      } else {
        skipped += 1;
      }
    }

    if (candidates.length > 0) {
      this.logger.log(
        `Recordatorios: ${sent} enviados de ${candidates.length} candidatos` +
          (skipped > 0
            ? `; ${skipped} sin enviar (correo no configurado o con error), se reintentarán.`
            : '.'),
      );
    }

    return sent;
  }

  /** Devuelve si el correo salió de verdad. */
  private async send(target: ReminderTarget): Promise<boolean> {
    const booking = this.toView(target);
    const confirmUrl =
      booking.status === 'PENDING'
        ? await this.actionUrl(booking.id, 'CONFIRM')
        : undefined;

    const { subject, html, text } = buildBookingMail('REMINDER', {
      booking,
      businessName: target.business.name,
      resourceLabel: resourceLabelFor(target.business.type),
      actions: {
        confirm: confirmUrl,
        reschedule: this.notifier.bookingsUrl(target.business.slug),
        cancel: await this.actionUrl(booking.id, 'CANCEL'),
      },
    });

    return this.mail.send({
      to: target.client.email as string,
      subject,
      html,
      text,
    });
  }

  private async actionUrl(
    bookingId: string,
    action: 'CONFIRM' | 'CANCEL',
  ): Promise<string> {
    const token = await this.actionTokens.issue(bookingId, action);

    return `${this.notifier.apiPublicUrl}/api/bookings/action?token=${token}`;
  }

  /** El target ya trae todo lo que la plantilla necesita. */
  private toView(target: ReminderTarget): BookingView {
    return {
      id: target.bookingId,
      status: target.status,
      date: toCalendarDay(target.startsAt),
      startTime: formatDayTime(minuteOfDay(target.startsAt)),
      endTime: formatDayTime(minuteOfDay(target.endsAt)),
      partySize: target.partySize,
      notes: null,
      // El recordatorio no habla de la tarjeta de sellos.
      loyaltyReward: false,
      client: { ...target.client, phone: '' },
      resource: { ...target.resource, kind: 'STAFF' },
      service: { ...target.service, durationMinutes: 0, price: null },
      reminderSentAt: null,
    };
  }
}
