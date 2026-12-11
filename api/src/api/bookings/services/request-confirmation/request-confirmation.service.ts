import { Injectable } from '@nestjs/common';

import type { RequestActor } from '../../../authentication';
import {
  BusinessRuleException,
  ErrorCode,
  InternalException,
} from '../../../common/exceptions';
import type { BookingView } from '../../dto';
import { BookingMailNotifier } from '../../support/booking-mail.notifier';
import {
  CONFIRMABLE_FROM,
  assertTransitionAllowed,
} from '../../support/booking-transitions';
import { GetBookingApi } from '../get-booking/get-booking.api';
import { RequestConfirmationApi } from './request-confirmation.api';

/**
 * A diferencia del recordatorio automático, aquí hay alguien esperando una
 * respuesta en pantalla: los fallos se cuentan en vez de tragarse. Distingue
 * "el cliente no tiene correo", "aún no lo confirma" y "el envío falló"
 * (lo rechazó el proveedor de correo; el detalle queda en el log).
 */
@Injectable()
export class RequestConfirmationService extends RequestConfirmationApi {
  constructor(
    private readonly getBooking: GetBookingApi,
    private readonly mailNotifier: BookingMailNotifier,
  ) {
    super();
  }

  async execute(actor: RequestActor, bookingId: string): Promise<BookingView> {
    const view = await this.getBooking.execute(
      { businessId: actor.businessId },
      bookingId,
    );

    // Sólo tiene sentido pedir confirmación de lo que sigue pendiente.
    assertTransitionAllowed(bookingId, view.status, CONFIRMABLE_FROM);

    if (!view.client.email) {
      throw new BusinessRuleException(
        ErrorCode.CLIENT_HAS_NO_EMAIL,
        'Este cliente no tiene correo registrado. Agrégalo en su ficha para poder pedirle confirmación.',
        { bookingId, clientId: view.client.id },
      );
    }

    if (!view.client.emailVerified) {
      throw new BusinessRuleException(
        ErrorCode.CLIENT_EMAIL_NOT_VERIFIED,
        'Este cliente aún no confirma su correo. Cuando abra el enlace que le mandamos podrás pedirle confirmación.',
        { bookingId, clientId: view.client.id },
      );
    }

    if (
      !(await this.mailNotifier.notify(
        'CONFIRMATION_REQUEST',
        view,
        actor.businessId,
      ))
    ) {
      throw new InternalException(
        ErrorCode.MAIL_DELIVERY_FAILED,
        'No se pudo enviar el correo al cliente. Inténtalo de nuevo en unos minutos.',
        { bookingId },
      );
    }

    return view;
  }
}
