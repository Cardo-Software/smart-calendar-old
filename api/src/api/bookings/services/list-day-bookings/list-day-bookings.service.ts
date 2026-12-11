import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BookingEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { dayBounds } from '../../../common/time';
import type { BookingView, DayBookingsQuery } from '../../dto';
import {
  bookingSelect,
  toBookingView,
  type BookingRawRow,
} from '../../support/booking-select';
import { ListDayBookingsApi } from './list-day-bookings.api';

@Injectable()
export class ListDayBookingsService extends ListDayBookingsApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    query: DayBookingsQuery,
  ): Promise<BookingView[]> {
    const { start, endExclusive } = dayBounds(query.date);
    const builder = bookingSelect(this.bookings.manager)
      .where('b.business_id = :businessId', { businessId: actor.businessId })
      .andWhere('b.starts_at >= :start AND b.starts_at < :end', {
        start,
        end: endExclusive,
      });

    if (query.resourceId) {
      builder.andWhere('b.resource_id = :resourceId', {
        resourceId: query.resourceId,
      });
    }

    const rows = await builder
      .orderBy('b.starts_at', 'ASC')
      .getRawMany<BookingRawRow>();

    return rows.map(toBookingView);
  }
}
