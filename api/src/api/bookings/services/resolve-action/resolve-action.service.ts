import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  BookingEntity,
  BookingStatus,
  CancelledBy,
} from '../../../../domain/smart_calendar/entities';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { BookingActionTokenService } from '../../support/booking-action-token.service';
import { BookingMailNotifier } from '../../support/booking-mail.notifier';
import {
  CANCELLABLE_FROM,
  CONFIRMABLE_FROM,
} from '../../support/booking-transitions';
import { BookingWriter } from '../../support/booking-writer';
import { OwnerMailNotifier } from '../../support/owner-mail.notifier';
import { ResolveBookingActionApi, ResolvedAction } from './resolve-action.api';

/**
 * No recibe actor ni comprueba acceso: aquí la credencial es el propio
 * token, firmado y atado a una reserva y una acción concretas. El tenant se
 * lee de la reserva, nunca de la petición.
 */
@Injectable()
export class ResolveBookingActionService extends ResolveBookingActionApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly actionTokens: BookingActionTokenService,
    private readonly writer: BookingWriter,
    private readonly mailNotifier: BookingMailNotifier,
    private readonly ownerNotifier: OwnerMailNotifier,
  ) {
    super();
  }

  async execute(token: string): Promise<ResolvedAction> {
    const { bookingId, action } = await this.actionTokens.verify(token);

    const booking = await this.bookings.findOne({
      where: { id: bookingId },
      select: ['id', 'business_id'],
    });
    const business = booking
      ? await this.businesses.execute({ id: booking.business_id })
      : null;

    if (!booking || !business) {
      throw new ResourceNotFoundException(
        ErrorCode.BOOKING_NOT_FOUND,
        'La reserva no existe.',
        { bookingId },
      );
    }

    const confirm = action === 'CONFIRM';
    const view = await this.writer.transition(
      { businessId: business.id },
      bookingId,
      confirm ? CONFIRMABLE_FROM : CANCELLABLE_FROM,
      confirm ? BookingStatus.CONFIRMED : BookingStatus.CANCELLED,
      // El enlace lo pulsa el cliente: su cancelación cuenta en su cupo.
      { cancelledBy: CancelledBy.CLIENT },
    );

    void this.mailNotifier.notify(
      confirm ? 'CONFIRMED' : 'CANCELLED',
      view,
      business,
    );
    // El enlace lo pulsó el cliente: el negocio se entera por correo.
    void this.ownerNotifier.notify(
      confirm ? 'CLIENT_CONFIRMED' : 'CLIENT_CANCELLED',
      view,
      business,
    );

    return { booking: view, businessSlug: business.slug };
  }
}
