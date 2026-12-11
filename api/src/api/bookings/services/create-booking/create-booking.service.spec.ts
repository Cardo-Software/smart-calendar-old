import type {
  BusinessRecord,
  GetBusinessByIdAdapterApi,
} from '../../../../domain/smart_calendar/adapters/business';
import type { GetClientByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/client';
import {
  BOOKING,
  BUSINESS,
  CLIENT,
  RESTAURANT,
} from '../../../../testing/fixtures';
import type { ClockService } from '../../../../providers/clock';
import type { GetAvailabilityApi } from '../../../availability';
import type { BookingMailNotifier } from '../../support/booking-mail.notifier';
import type { BookingWriter } from '../../support/booking-writer';
import { CreateBookingService } from './create-booking.service';

const SLOTS = [
  { startTime: '10:00', endTime: '10:45' },
  { startTime: '10:45', endTime: '11:30' },
];

/** Hora de pared del negocio en el momento de reservar. */
const WALL_NOW = new Date('2026-09-14T12:00:00.000Z');

function build(business: BusinessRecord = BUSINESS) {
  const businesses = {
    execute: jest.fn(async () => business),
  } as unknown as GetBusinessByIdAdapterApi;
  const clients = {
    execute: jest.fn(async ({ id }: { id: string }) =>
      id === CLIENT.id ? CLIENT : null,
    ),
  } as unknown as GetClientByIdAdapterApi;
  const availability = {
    execute: jest.fn(async () => ({
      date: '2026-09-20',
      resourceId: 'res-1',
      serviceId: 'svc-1',
      durationMinutes: 45,
      slots: SLOTS,
    })),
  } as unknown as GetAvailabilityApi;
  const writer = {
    create: jest.fn(async () => BOOKING),
  } as unknown as BookingWriter;
  const mailNotifier = {
    notify: jest.fn(async () => true),
  } as unknown as BookingMailNotifier;
  const clock = {
    wallClockIn: jest.fn(() => WALL_NOW),
  } as unknown as ClockService;

  return {
    service: new CreateBookingService(
      businesses,
      clients,
      availability,
      writer,
      mailNotifier,
      clock,
    ),
    availability,
    writer,
    mailNotifier,
  };
}

const command = {
  resourceId: 'res-1',
  serviceId: 'svc-1',
  date: '2026-09-20',
  startTime: '10:45',
};

describe('CreateBookingService', () => {
  it('desde mostrador exige clientId y guarda el hueco tal como lo ofreció la disponibilidad', async () => {
    const { service, writer, mailNotifier } = build();

    await service.execute(
      { businessId: 'biz-1' },
      { ...command, clientId: 'cli-1' },
    );

    expect(writer.create).toHaveBeenCalledWith({
      businessId: 'biz-1',
      clientId: 'cli-1',
      resourceId: 'res-1',
      serviceId: 'svc-1',
      startsAt: new Date('2026-09-20T10:45:00.000Z'),
      endsAt: new Date('2026-09-20T11:30:00.000Z'),
      partySize: null,
      notes: null,
      clientLimits: undefined,
    });
    expect(mailNotifier.notify).toHaveBeenCalledWith(
      'CREATED',
      BOOKING,
      BUSINESS,
    );
  });

  it('desde mostrador sin clientId responde 400', async () => {
    const { service } = build();

    await expect(
      service.execute({ businessId: 'biz-1' }, command),
    ).rejects.toMatchObject({
      code: 'CLIENT_ID_REQUIRED',
    });
  });

  it('desde mostrador un cliente inexistente (o de otro negocio) responde 404', async () => {
    const { service } = build();

    await expect(
      service.execute(
        { businessId: 'biz-1' },
        { ...command, clientId: 'cli-ajeno' },
      ),
    ).rejects.toMatchObject({ code: 'CLIENT_NOT_FOUND' });
  });

  it('el cliente reserva para sí mismo aunque no mande clientId', async () => {
    const { service, writer } = build();

    await service.execute({ businessId: 'biz-1', clientId: 'cli-1' }, command);

    expect(writer.create).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: 'cli-1' }),
    );
  });

  it('cuando reserva el cliente, el writer aplica el tope de reservas activas con la hora del negocio', async () => {
    const { service, writer } = build();

    await service.execute({ businessId: 'biz-1', clientId: 'cli-1' }, command);

    expect(writer.create).toHaveBeenCalledWith(
      expect.objectContaining({ clientLimits: { now: WALL_NOW } }),
    );
  });

  it('el cliente no puede reservar en nombre de otro', async () => {
    const { service } = build();

    await expect(
      service.execute(
        { businessId: 'biz-1', clientId: 'cli-1' },
        { ...command, clientId: 'cli-2' },
      ),
    ).rejects.toMatchObject({ code: 'CANNOT_BOOK_FOR_OTHERS' });
  });

  it('rechaza una hora que la disponibilidad no ofreció', async () => {
    const { service, writer } = build();

    await expect(
      service.execute(
        { businessId: 'biz-1', clientId: 'cli-1' },
        { ...command, startTime: '10:15' },
      ),
    ).rejects.toMatchObject({ code: 'SLOT_NOT_AVAILABLE' });
    expect(writer.create).not.toHaveBeenCalled();
  });

  it('en un restaurante los comensales son obligatorios y viajan a la disponibilidad', async () => {
    const { service, availability, writer } = build(RESTAURANT);

    await expect(
      service.execute({ businessId: 'biz-2', clientId: 'cli-1' }, command),
    ).rejects.toMatchObject({ code: 'PARTY_SIZE_REQUIRED' });

    await service.execute(
      { businessId: 'biz-2', clientId: 'cli-1' },
      { ...command, partySize: 4 },
    );

    expect(availability.execute).toHaveBeenLastCalledWith(
      expect.objectContaining({ partySize: 4 }),
    );
    expect(writer.create).toHaveBeenCalledWith(
      expect.objectContaining({ partySize: 4 }),
    );
  });

  it('fuera de restaurantes los comensales se ignoran', async () => {
    const { service, writer } = build();

    await service.execute(
      { businessId: 'biz-1', clientId: 'cli-1' },
      { ...command, partySize: 3 },
    );

    expect(writer.create).toHaveBeenCalledWith(
      expect.objectContaining({ partySize: null }),
    );
  });
});
