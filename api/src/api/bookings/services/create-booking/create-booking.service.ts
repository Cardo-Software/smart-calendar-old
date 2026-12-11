import { Injectable } from '@nestjs/common';

import {
  GetBusinessByIdAdapterApi,
  type BusinessRecord,
} from '../../../../domain/smart_calendar/adapters/business';
import { GetClientByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/client';
import { BusinessType } from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import { GetAvailabilityApi } from '../../../availability';
import {
  AuthorizationException,
  BusinessRuleException,
  ErrorCode,
  ResourceNotFoundException,
  ValidationException,
} from '../../../common/exceptions';
import { parseDayTime, toInstant } from '../../../common/time';
import type { BookingView } from '../../dto';
import { BookingMailNotifier } from '../../support/booking-mail.notifier';
import { BookingWriter } from '../../support/booking-writer';
import {
  CreateBookingActor,
  CreateBookingApi,
  CreateBookingCommand,
} from './create-booking.api';

@Injectable()
export class CreateBookingService extends CreateBookingApi {
  constructor(
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly clients: GetClientByIdAdapterApi,
    private readonly availability: GetAvailabilityApi,
    private readonly writer: BookingWriter,
    private readonly mailNotifier: BookingMailNotifier,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    actor: CreateBookingActor,
    command: CreateBookingCommand,
  ): Promise<BookingView> {
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    const clientId = await this.resolveClientId(actor, command);
    const partySize = this.resolvePartySize(business, command);

    // Reutilizar el cálculo de disponibilidad hace que sólo se pueda reservar
    // una hora que la propia API habría ofrecido: valida de una vez el
    // recurso, el servicio, la capacidad, el horario y la rejilla.
    const availability = await this.availability.execute({
      businessId: business.id,
      resourceId: command.resourceId,
      serviceId: command.serviceId,
      date: command.date,
      partySize: partySize ?? undefined,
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

    const view = await this.writer.create({
      businessId: business.id,
      clientId,
      resourceId: command.resourceId,
      serviceId: command.serviceId,
      startsAt: toInstant(command.date, parseDayTime(slot.startTime)),
      endsAt: toInstant(command.date, parseDayTime(slot.endTime)),
      partySize,
      notes: command.notes ?? null,
      // Sólo el cliente tiene tope de reservas activas; el mostrador decide.
      clientLimits: actor.clientId
        ? { now: this.clock.wallClockIn(business.timezone) }
        : undefined,
    });

    // El correo nunca debe tumbar la reserva: MailService registra sus
    // propios errores.
    void this.mailNotifier.notify('CREATED', view, business);

    return view;
  }

  private async resolveClientId(
    actor: CreateBookingActor,
    command: CreateBookingCommand,
  ): Promise<string> {
    if (actor.clientId) {
      if (command.clientId && command.clientId !== actor.clientId) {
        throw new AuthorizationException(
          ErrorCode.CANNOT_BOOK_FOR_OTHERS,
          'No puedes reservar en nombre de otro cliente.',
        );
      }

      return actor.clientId;
    }

    if (!command.clientId) {
      throw new ValidationException(
        ErrorCode.CLIENT_ID_REQUIRED,
        'Indica para qué cliente es la reserva.',
      );
    }

    const client = await this.clients.execute({
      businessId: actor.businessId,
      id: command.clientId,
    });

    if (!client) {
      throw new ResourceNotFoundException(
        ErrorCode.CLIENT_NOT_FOUND,
        'El cliente no existe.',
        { clientId: command.clientId },
      );
    }

    return client.id;
  }

  /** Un restaurante siempre pide comensales; el resto lo ignora. */
  private resolvePartySize(
    business: BusinessRecord,
    command: CreateBookingCommand,
  ): number | null {
    if (business.type !== BusinessType.RESTAURANT) {
      return null;
    }

    if (!command.partySize) {
      throw new ValidationException(
        ErrorCode.PARTY_SIZE_REQUIRED,
        'Indica para cuántas personas es la reserva.',
      );
    }

    return command.partySize;
  }
}
