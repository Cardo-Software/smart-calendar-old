import type { Repository } from 'typeorm';

import type { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { BookingEntity } from '../../../../domain/smart_calendar/entities';
import { BOOKING, BUSINESS } from '../../../../testing/fixtures';
import type { BookingView } from '../../dto';
import type {
  BookingAction,
  BookingActionTokenService,
} from '../../support/booking-action-token.service';
import type { GetBookingApi } from '../get-booking';
import { PreviewBookingActionService } from './preview-action.service';

function build(options: {
  action?: BookingAction;
  booking?: BookingView | null;
  tokenValid?: boolean;
}) {
  const booking = options.booking === undefined ? BOOKING : options.booking;
  const bookings = {
    findOne: jest.fn(async () =>
      booking ? { id: booking.id, business_id: BUSINESS.id } : null,
    ),
  } as unknown as Repository<BookingEntity>;
  const businesses = {
    execute: jest.fn(async () => BUSINESS),
  } as unknown as GetBusinessByIdAdapterApi;
  const actionTokens = {
    verify: jest.fn(async () => {
      if (options.tokenValid === false) {
        throw new Error('invalid');
      }

      return { bookingId: BOOKING.id, action: options.action ?? 'CONFIRM' };
    }),
  } as unknown as BookingActionTokenService;
  const getBooking = {
    execute: jest.fn(async () => booking),
  } as unknown as GetBookingApi;

  return {
    service: new PreviewBookingActionService(
      bookings,
      businesses,
      actionTokens,
      getBooking,
    ),
    bookings,
  };
}

describe('PreviewBookingActionService', () => {
  it('devuelve la reserva y la acción sin cambiar nada', async () => {
    const { service } = build({ action: 'CONFIRM' });

    const preview = await service.execute('tok');

    expect(preview.booking.id).toBe('bk-1');
    expect(preview.action).toBe('CONFIRM');
    expect(preview.businessSlug).toBe(BUSINESS.slug);
    expect(preview.applicable).toBe(true);
  });

  it('marca como no aplicable confirmar una reserva ya confirmada', async () => {
    const { service } = build({
      action: 'CONFIRM',
      booking: { ...BOOKING, status: 'CONFIRMED' },
    });

    expect((await service.execute('tok')).applicable).toBe(false);
  });

  it('cancelar sigue siendo aplicable sobre una reserva confirmada', async () => {
    const { service } = build({
      action: 'CANCEL',
      booking: { ...BOOKING, status: 'CONFIRMED' },
    });

    expect((await service.execute('tok')).applicable).toBe(true);
  });

  it('una reserva cancelada no admite ninguna de las dos acciones', async () => {
    const { service } = build({
      action: 'CANCEL',
      booking: { ...BOOKING, status: 'CANCELLED' },
    });

    expect((await service.execute('tok')).applicable).toBe(false);
  });

  it('responde 404 si la reserva del token ya no existe', async () => {
    const { service } = build({ booking: null });

    await expect(service.execute('tok')).rejects.toMatchObject({
      code: 'BOOKING_NOT_FOUND',
    });
  });

  it('propaga el error de un token inválido', async () => {
    const { service } = build({ tokenValid: false });

    await expect(service.execute('tok')).rejects.toThrow('invalid');
  });
});
