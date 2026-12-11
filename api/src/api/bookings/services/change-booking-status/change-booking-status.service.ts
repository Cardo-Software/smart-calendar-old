import { Injectable } from '@nestjs/common';

import { BookingStatus } from '../../../../domain/smart_calendar/entities';
import type { BookingView } from '../../dto';
import { BookingMailNotifier } from '../../support/booking-mail.notifier';
import type { BookingMailEvent } from '../../support/booking-mail.templates';
import type { OwnerBookingMailEvent } from '../../support/owner-booking-mail.templates';
import { OwnerMailNotifier } from '../../support/owner-mail.notifier';
import type { BookingScope } from '../../support/booking-scope';
import {
  CANCELLABLE_FROM,
  CLOSABLE_FROM,
  CONFIRMABLE_FROM,
} from '../../support/booking-transitions';
import { BookingWriter } from '../../support/booking-writer';
import {
  BookingStatusAction,
  ChangeBookingStatusApi,
} from './change-booking-status.api';

interface TransitionSpec {
  allowedFrom: readonly BookingStatus[];
  next: BookingStatus;
  /** Correo al cliente; los cierres administrativos no avisan. */
  mail?: BookingMailEvent;
  /** Correo al dueño cuando lo hace el propio cliente. */
  ownerMail?: OwnerBookingMailEvent;
}

const TRANSITIONS: Record<BookingStatusAction, TransitionSpec> = {
  confirm: {
    allowedFrom: CONFIRMABLE_FROM,
    next: BookingStatus.CONFIRMED,
    mail: 'CONFIRMED',
    ownerMail: 'CLIENT_CONFIRMED',
  },
  cancel: {
    allowedFrom: CANCELLABLE_FROM,
    next: BookingStatus.CANCELLED,
    mail: 'CANCELLED',
    ownerMail: 'CLIENT_CANCELLED',
  },
  complete: { allowedFrom: CLOSABLE_FROM, next: BookingStatus.COMPLETED },
  'no-show': { allowedFrom: CLOSABLE_FROM, next: BookingStatus.NO_SHOW },
};

@Injectable()
export class ChangeBookingStatusService extends ChangeBookingStatusApi {
  constructor(
    private readonly writer: BookingWriter,
    private readonly mailNotifier: BookingMailNotifier,
    private readonly ownerNotifier: OwnerMailNotifier,
  ) {
    super();
  }

  async execute(
    scope: BookingScope,
    bookingId: string,
    action: BookingStatusAction,
  ): Promise<BookingView> {
    const spec = TRANSITIONS[action];
    const view = await this.writer.transition(
      scope,
      bookingId,
      spec.allowedFrom,
      spec.next,
    );

    if (spec.mail) {
      void this.mailNotifier.notify(spec.mail, view, scope.businessId);
    }

    if (spec.ownerMail && scope.clientId) {
      void this.ownerNotifier.notify(spec.ownerMail, view, scope.businessId);
    }

    return view;
  }
}
