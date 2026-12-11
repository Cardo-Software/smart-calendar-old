import type { Repository } from 'typeorm';

import type { BookingEntity } from '../../../../domain/smart_calendar/entities';
import { BOOKING } from '../../../../testing/fixtures';
import type { GetAvailabilityApi } from '../../../availability';
import type { BookingMailNotifier } from '../../support/booking-mail.notifier';
import type { BookingWriter } from '../../support/booking-writer';
import type { OwnerMailNotifier } from '../../support/owner-mail.notifier';
import { RescheduleBookingService } from './reschedule-booking.service';

const CURRENT = {
  id: 'bk-1',
  status: 'PENDING',
  resource_id: 'res-1',
  service_id: 'svc-1',
  party_size: null,
} as unknown as BookingEntity;

function build(current: BookingEntity = CURRENT) {
  const bookings = { manager: {} } as unknown as Repository<BookingEntity>;
  const availability = {
    execute: jest.fn(async () => ({
      date: '2026-09-21',
      resourceId: 'res-1',
      serviceId: 'svc-1',
      durationMinutes: 45,
      slots: [{ startTime: '12:00', endTime: '12:45' }],
    })),
  } as unknown as GetAvailabilityApi;
  const writer = {
    findScoped: jest.fn(async () => current),
    reschedule: jest.fn(async () => ({
      ...BOOKING,
      date: '2026-09-21',
      startTime: '12:00',
    })),
  } as unknown as BookingWriter;
  const mailNotifier = {
    notify: jest.fn(async () => true),
  } as unknown as BookingMailNotifier;

  const ownerNotifier = {
    notify: jest.fn(async () => undefined),
  } as unknown as OwnerMailNotifier;

  return {
    service: new RescheduleBookingService(
      bookings,
      availability,
      writer,
      mailNotifier,
      ownerNotifier,
    ),
    availability,
    writer,
    mailNotifier,
    ownerNotifier,
  };
}

describe('RescheduleBookingService', () => {
  it('si reagenda el cliente, el dueño recibe un correo; si es el negocio, no', async () => {
    const asClient = build();
    await asClient.service.execute(
      { businessId: 'biz-1', clientId: 'cli-1' },
      'bk-1',
      { date: '2026-09-21', startTime: '12:00' },
    );
    expect(asClient.ownerNotifier.notify).toHaveBeenCalledWith(
      'CLIENT_RESCHEDULED',
      expect.objectContaining({ id: 'bk-1' }),
      'biz-1',
    );

    const asDesk = build();
    await asDesk.service.execute({ businessId: 'biz-1' }, 'bk-1', {
      date: '2026-09-21',
      startTime: '12:00',
    });
    expect(asDesk.ownerNotifier.notify).not.toHaveBeenCalled();
  });

  it('busca hueco excluyendo la propia reserva y mueve el horario', async () => {
    const { service, availability, writer, mailNotifier } = build();

    await service.execute({ businessId: 'biz-1' }, 'bk-1', {
      date: '2026-09-21',
      startTime: '12:00',
    });

    expect(availability.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'res-1',
        serviceId: 'svc-1',
        excludeBookingId: 'bk-1',
      }),
    );
    expect(writer.reschedule).toHaveBeenCalledWith(
      { businessId: 'biz-1' },
      'bk-1',
      ['PENDING', 'CONFIRMED'],
      expect.objectContaining({
        startsAt: new Date('2026-09-21T12:00:00.000Z'),
        endsAt: new Date('2026-09-21T12:45:00.000Z'),
      }),
    );
    expect(mailNotifier.notify).toHaveBeenCalledWith(
      'RESCHEDULED',
      expect.anything(),
      'biz-1',
    );
  });

  it('desde mostrador se puede reasignar a otro recurso: el hueco se busca en su agenda', async () => {
    const { service, availability, writer } = build();

    await service.execute({ businessId: 'biz-1' }, 'bk-1', {
      date: '2026-09-21',
      startTime: '12:00',
      resourceId: 'res-2',
    });

    expect(availability.execute).toHaveBeenCalledWith(
      expect.objectContaining({ resourceId: 'res-2' }),
    );
    expect(writer.reschedule).toHaveBeenCalledWith(
      expect.anything(),
      'bk-1',
      expect.anything(),
      expect.objectContaining({ resourceId: 'res-2' }),
    );
  });

  it('el cliente no puede cambiar recurso ni servicio', async () => {
    const { service, writer } = build();

    await expect(
      service.execute({ businessId: 'biz-1', clientId: 'cli-1' }, 'bk-1', {
        date: '2026-09-21',
        startTime: '12:00',
        resourceId: 'res-2',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(writer.reschedule).not.toHaveBeenCalled();
  });

  it('una reserva cerrada no se reagenda y no consulta disponibilidad', async () => {
    const { service, availability } = build({
      ...CURRENT,
      status: 'CANCELLED',
    });

    await expect(
      service.execute({ businessId: 'biz-1' }, 'bk-1', {
        date: '2026-09-21',
        startTime: '12:00',
      }),
    ).rejects.toMatchObject({ code: 'BOOKING_INVALID_STATE' });
    expect(availability.execute).not.toHaveBeenCalled();
  });

  it('rechaza una hora que no está entre los huecos', async () => {
    const { service } = build();

    await expect(
      service.execute({ businessId: 'biz-1' }, 'bk-1', {
        date: '2026-09-21',
        startTime: '12:15',
      }),
    ).rejects.toMatchObject({ code: 'SLOT_NOT_AVAILABLE' });
  });
});
