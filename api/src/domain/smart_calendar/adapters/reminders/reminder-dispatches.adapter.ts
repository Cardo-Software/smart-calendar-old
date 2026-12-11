import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BookingEntity } from '../../entities';
import { ReminderDispatchesApi } from './reminder-dispatches.adapter.api';

@Injectable()
export class ReminderDispatchesAdapter extends ReminderDispatchesApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
  ) {
    super();
  }

  async markSent(bookingId: string, at: Date): Promise<void> {
    await this.bookings.update({ id: bookingId }, { reminder_sent_at: at });
  }
}
