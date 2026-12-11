import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BookingEntity } from '../../../../domain/smart_calendar/entities';
import { GetAvailabilityApi } from '../../../availability';
import {
  AuthorizationException,
  BusinessRuleException,
  ErrorCode,
} from '../../../common/exceptions';
import { parseDayTime, toInstant } from '../../../common/time';
import type { BookingView } from '../../dto';
import { BookingMailNotifier } from '../../support/booking-mail.notifier';
import type { BookingScope } from '../../support/booking-scope';
import { OwnerMailNotifier } from '../../support/owner-mail.notifier';
import {
  RESCHEDULABLE_FROM,
  assertTransitionAllowed,
} from '../../support/booking-transitions';
import { BookingWriter } from '../../support/booking-writer';
import {
  RescheduleBookingApi,
  RescheduleBookingCommand,
} from './reschedule-booking.api';

@Injectable()
export class RescheduleBookingService extends RescheduleBookingApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
    private readonly availability: GetAvailabilityApi,
    private readonly writer: BookingWriter,
    private readonly mailNotifier: BookingMailNotifier,
    private readonly ownerNotifier: OwnerMailNotifier,
  ) {
    super();
  }

  async execute(
    scope: BookingScope,
    bookingId: string,
    command: RescheduleBookingCommand,
  ): Promise<BookingView> {
    // Reasignar recurso o servicio es cosa del mostrador: el cliente sólo
    // mueve su propia reserva de hora.
    if (scope.clientId && (command.resourceId || command.serviceId)) {
      throw new AuthorizationException(
        ErrorCode.FORBIDDEN,
        'Sólo el negocio puede cambiar el recurso o el servicio de una reserva.',
      );
    }

    const current = await this.writer.findScoped(
      this.bookings.manager,
      scope,
      bookingId,
    );

    // Comprobación temprana para no gastar consultas de disponibilidad en una
    // reserva ya cerrada; el writer la repite dentro de la transacción.
    assertTransitionAllowed(bookingId, current.status, RESCHEDULABLE_FROM);

    const resourceId = command.resourceId ?? current.resource_id;
    const serviceId = command.serviceId ?? current.service_id;

    const availability = await this.availability.execute({
      businessId: scope.businessId,
      resourceId,
      serviceId,
      date: command.date,
      partySize: current.party_size ?? undefined,
      excludeBookingId: bookingId,
    });

    const slot = availability.slots.find(
      (candidate) => candidate.startTime === command.startTime,
    );

    if (!slot) {
      throw new BusinessRuleException(
        ErrorCode.SLOT_NOT_AVAILABLE,
        'Ese horario no está disponible. Elige otro.',
        { date: command.date, startTime: command.startTime },
      );
    }

    const view = await this.writer.reschedule(
      scope,
      bookingId,
      RESCHEDULABLE_FROM,
      {
        startsAt: toInstant(command.date, parseDayTime(slot.startTime)),
        endsAt: toInstant(command.date, parseDayTime(slot.endTime)),
        resourceId: command.resourceId,
        serviceId: command.serviceId,
      },
    );

    void this.mailNotifier.notify('RESCHEDULED', view, scope.businessId);

    // Si reagenda el cliente, el negocio se entera por correo.
    if (scope.clientId) {
      void this.ownerNotifier.notify(
        'CLIENT_RESCHEDULED',
        view,
        scope.businessId,
      );
    }

    return view;
  }
}
