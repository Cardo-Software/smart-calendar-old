import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BookingEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { ErrorCode, ValidationException } from '../../../common/exceptions';
import { addDays, dayBounds } from '../../../common/time';
import type { BookingView, RangeBookingsQuery } from '../../dto';
import {
  bookingSelect,
  toBookingView,
  type BookingRawRow,
} from '../../support/booking-select';
import { ListRangeBookingsApi } from './list-range-bookings.api';

const MAX_RANGE_DAYS = 31;

@Injectable()
export class ListRangeBookingsService extends ListRangeBookingsApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    query: RangeBookingsQuery,
  ): Promise<BookingView[]> {
    if (
      query.to < query.from ||
      addDays(query.from, MAX_RANGE_DAYS) <= query.to
    ) {
      throw new ValidationException(
        ErrorCode.INVALID_REQUEST,
        `El rango debe ir de menor a mayor y cubrir como máximo ${MAX_RANGE_DAYS} días.`,
        { from: query.from, to: query.to },
      );
    }

    const builder = bookingSelect(this.bookings.manager)
      .where('b.business_id = :businessId', { businessId: actor.businessId })
      .andWhere('b.starts_at >= :start AND b.starts_at < :end', {
        start: dayBounds(query.from).start,
        end: dayBounds(query.to).endExclusive,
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
