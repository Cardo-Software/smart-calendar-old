import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BookingEntity } from '../../../../domain/smart_calendar/entities';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import type { BookingView } from '../../dto';
import type { BookingScope } from '../../support/booking-scope';
import {
  bookingSelect,
  toBookingView,
  type BookingRawRow,
} from '../../support/booking-select';
import { GetBookingApi } from './get-booking.api';

@Injectable()
export class GetBookingService extends GetBookingApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
  ) {
    super();
  }

  async execute(scope: BookingScope, bookingId: string): Promise<BookingView> {
    const builder = bookingSelect(this.bookings.manager)
      .where('b.id = :bookingId', { bookingId })
      .andWhere('b.business_id = :businessId', {
        businessId: scope.businessId,
      });

    if (scope.clientId) {
      builder.andWhere('b.client_id = :clientId', { clientId: scope.clientId });
    }

    const row = await builder.getRawOne<BookingRawRow>();

    if (!row) {
      throw new ResourceNotFoundException(
        ErrorCode.BOOKING_NOT_FOUND,
        'La reserva no existe.',
        { bookingId },
      );
    }

    return toBookingView(row);
  }
}
