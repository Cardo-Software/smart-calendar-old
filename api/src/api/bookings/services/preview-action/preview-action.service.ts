import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { BookingEntity } from '../../../../domain/smart_calendar/entities';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { BookingActionTokenService } from '../../support/booking-action-token.service';
import {
  CANCELLABLE_FROM,
  CONFIRMABLE_FROM,
} from '../../support/booking-transitions';
import { GetBookingApi } from '../get-booking';
import {
  PreviewBookingActionApi,
  type ActionPreview,
} from './preview-action.api';

@Injectable()
export class PreviewBookingActionService extends PreviewBookingActionApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly actionTokens: BookingActionTokenService,
    private readonly getBooking: GetBookingApi,
  ) {
    super();
  }

  async execute(token: string): Promise<ActionPreview> {
    const { bookingId, action } = await this.actionTokens.verify(token);

    // El tenant sale de la reserva: el token sólo trae su id.
    const row = await this.bookings.findOne({
      where: { id: bookingId },
      select: ['id', 'business_id'],
    });
    const business = row
      ? await this.businesses.execute({ id: row.business_id })
      : null;
    const booking =
      row && business
        ? await this.getBooking.execute({ businessId: business.id }, bookingId)
        : null;

    if (!booking || !business) {
      throw new ResourceNotFoundException(
        ErrorCode.BOOKING_NOT_FOUND,
        'La reserva no existe.',
        { bookingId },
      );
    }

    const allowedFrom =
      action === 'CONFIRM' ? CONFIRMABLE_FROM : CANCELLABLE_FROM;

    return {
      booking,
      action,
      businessName: business.name,
      businessSlug: business.slug,
      applicable: allowedFrom.includes(booking.status),
    };
  }
}
