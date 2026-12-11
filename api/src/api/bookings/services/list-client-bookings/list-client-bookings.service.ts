import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { BookingEntity } from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import type { BookingView } from '../../dto';
import {
  bookingSelect,
  toBookingView,
  type BookingRawRow,
} from '../../support/booking-select';
import {
  ListClientBookingsApi,
  ListClientBookingsQuery,
} from './list-client-bookings.api';

@Injectable()
export class ListClientBookingsService extends ListClientBookingsApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(query: ListClientBookingsQuery): Promise<BookingView[]> {
    const business = await this.businesses.execute({ id: query.businessId });
    const now = this.clock.wallClockIn(business?.timezone ?? 'UTC');

    const builder = bookingSelect(this.bookings.manager)
      .where('b.business_id = :businessId', { businessId: query.businessId })
      .andWhere('b.client_id = :clientId', { clientId: query.clientId });

    // "Próximas" son las que aún no arrancan; "pasadas" las que ya
    // terminaron: una reserva en curso no es pasada.
    if (query.scope === 'upcoming') {
      builder.andWhere('b.starts_at >= :now', { now });
    } else if (query.scope === 'past') {
      builder.andWhere('b.ends_at < :now', { now });
    }

    // Ascendente para lo que viene, descendente para lo ocurrido: en ambos
    // casos lo más cercano a hoy queda primero.
    const rows = await builder
      .orderBy('b.starts_at', query.scope === 'upcoming' ? 'ASC' : 'DESC')
      .getRawMany<BookingRawRow>();

    return rows.map(toBookingView);
  }
}
