import type {
  ReminderDispatchesApi,
  ReminderTarget,
  ReminderTargetsApi,
} from '../../../../domain/smart_calendar/adapters/reminders';
import type { ClockService } from '../../../../providers/clock';
import type { MailService } from '../../../../providers/mail';
import type { BookingActionTokenService } from '../../support/booking-action-token.service';
import type { BookingMailNotifier } from '../../support/booking-mail.notifier';
import { SendRemindersService } from './send-reminders.service';

/** Ahora real: 2026-09-14 18:00Z = 12:00 en Ciudad de México (UTC-6). */
const NOW = new Date('2026-09-14T18:00:00.000Z');

function target(
  overrides: Partial<ReminderTarget> & { startsAt: Date },
): ReminderTarget {
  return {
    bookingId: 'bk-1',
    status: 'PENDING',
    endsAt: new Date(overrides.startsAt.getTime() + 45 * 60_000),
    partySize: null,
    client: {
      id: 'cli-1',
      name: 'María',
      email: 'maria@example.com',
      emailVerified: true,
    },
    resource: { id: 'res-1', name: 'Ana' },
    service: { id: 'svc-1', name: 'Corte' },
    business: {
      id: 'biz-1',
      slug: 'estetica-luz',
      name: 'Estética Luz',
      type: 'SALON',
      timezone: 'America/Mexico_City',
      reminderHoursBefore: 24,
    },
    ...overrides,
  };
}

function build(candidates: ReminderTarget[], delivered = true) {
  const targets = {
    candidates: jest.fn(async () => candidates),
  } as unknown as ReminderTargetsApi;
  const dispatches = {
    markSent: jest.fn(async () => undefined),
  } as unknown as ReminderDispatchesApi;
  const mail = {
    send: jest.fn(async () => delivered),
  } as unknown as MailService;
  const actionTokens = {
    issue: jest.fn(async (_id: string, action: string) => `tok-${action}`),
  } as unknown as BookingActionTokenService;
  const notifier = {
    apiPublicUrl: 'https://api.test',
    bookingsUrl: (slug: string) => `https://app.test/n/${slug}/mis-reservas`,
  } as unknown as BookingMailNotifier;
  const clock = { now: () => NOW } as unknown as ClockService;

  return {
    service: new SendRemindersService(
      targets,
      dispatches,
      mail,
      actionTokens,
      notifier,
      clock,
    ),
    dispatches,
    mail,
  };
}

describe('SendRemindersService', () => {
  it('envía el recordatorio de una reserva dentro de la ventana del negocio y la marca', async () => {
    // Mañana 10:00 hora local -> 22 h de distancia: dentro de las 24 h.
    const { service, mail, dispatches } = build([
      target({ startsAt: new Date('2026-09-15T10:00:00.000Z') }),
    ]);

    const sent = await service.run();

    expect(sent).toBe(1);
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'maria@example.com',
        subject: expect.stringContaining('Estética Luz'),
        html: expect.stringContaining('tok-CONFIRM'),
      }),
    );
    expect(dispatches.markSent).toHaveBeenCalledWith('bk-1', NOW);
  });

  it('respeta la ventana de cada negocio: con 24 h una reserva a 30 h aún no toca', async () => {
    const { service, mail, dispatches } = build([
      target({ startsAt: new Date('2026-09-15T18:00:00.000Z') }),
    ]);

    await service.run();

    expect(mail.send).not.toHaveBeenCalled();
    expect(dispatches.markSent).not.toHaveBeenCalled();
  });

  it('con 48 h configuradas, la misma reserva a 30 h sí se avisa', async () => {
    const base = target({ startsAt: new Date('2026-09-15T18:00:00.000Z') });
    const { service, mail } = build([
      { ...base, business: { ...base.business, reminderHoursBefore: 48 } },
    ]);

    expect(await service.run()).toBe(1);
    expect(mail.send).toHaveBeenCalledTimes(1);
  });

  it('compara en la hora de pared del negocio, no en la del servidor', async () => {
    // 2026-09-15 03:00Z son las 21:00 del día 14 en México: a 9 h -> toca.
    // Para un negocio en Tokio (UTC+9) serían las 12:00 del 15: a 24 h justas.
    const mexico = target({ startsAt: new Date('2026-09-14T21:00:00.000Z') });
    const { service, mail } = build([mexico]);

    expect(await service.run()).toBe(1);
    expect(mail.send).toHaveBeenCalledTimes(1);
  });

  it('una reserva que ya empezó se marca sin enviar nada', async () => {
    const { service, mail, dispatches } = build([
      target({ startsAt: new Date('2026-09-14T09:00:00.000Z') }),
    ]);

    expect(await service.run()).toBe(0);
    expect(mail.send).not.toHaveBeenCalled();
    expect(dispatches.markSent).toHaveBeenCalledWith('bk-1', NOW);
  });

  it('sin correo del cliente se marca como resuelta para no reevaluarla cada vuelta', async () => {
    const base = target({ startsAt: new Date('2026-09-15T10:00:00.000Z') });
    const { service, mail, dispatches } = build([
      { ...base, client: { ...base.client, email: null } },
    ]);

    expect(await service.run()).toBe(0);
    expect(mail.send).not.toHaveBeenCalled();
    expect(dispatches.markSent).toHaveBeenCalledTimes(1);
  });

  it('a un correo sin confirmar no le manda el recordatorio', async () => {
    const base = target({ startsAt: new Date('2026-09-15T10:00:00.000Z') });
    const { service, mail, dispatches } = build([
      { ...base, client: { ...base.client, emailVerified: false } },
    ]);

    expect(await service.run()).toBe(0);
    expect(mail.send).not.toHaveBeenCalled();
    expect(dispatches.markSent).toHaveBeenCalledTimes(1);
  });

  it('una reserva ya confirmada no lleva botón de confirmar', async () => {
    const { service, mail } = build([
      target({
        startsAt: new Date('2026-09-15T10:00:00.000Z'),
        status: 'CONFIRMED',
      }),
    ]);

    await service.run();

    const { html } = (mail.send as jest.Mock).mock.calls[0][0] as {
      html: string;
    };
    expect(html).not.toContain('tok-CONFIRM');
    expect(html).toContain('tok-CANCEL');
  });

  it('si el correo no sale (SMTP sin configurar o caído) no se marca ni se cuenta: la siguiente vuelta lo reintenta', async () => {
    const { service, mail, dispatches } = build(
      [target({ startsAt: new Date('2026-09-15T10:00:00.000Z') })],
      false,
    );

    expect(await service.run()).toBe(0);
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(dispatches.markSent).not.toHaveBeenCalled();
  });
});
