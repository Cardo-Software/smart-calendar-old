import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';

import {
  GetBusinessByIdAdapterApi,
  type BusinessRecord,
} from '../../../domain/smart_calendar/adapters/business';
import {
  AccountEntity,
  AccountRole,
} from '../../../domain/smart_calendar/entities';
import { MailService } from '../../../providers/mail';
import type { BookingView } from '../dto/booking.view';
import {
  buildOwnerBookingMail,
  type OwnerBookingMailEvent,
} from './owner-booking-mail.templates';
import { resourceLabelFor } from './resource-label';

/**
 * Avisa al dueño del negocio cuando un cliente confirma, cancela o reagenda
 * su cita —desde la app o con el enlace del correo—. Lo que hace el propio
 * negocio desde el panel no se le avisa: ya lo sabe.
 *
 * Va a las cuentas OWNER con el correo confirmado. Nunca lanza.
 */
@Injectable()
export class OwnerMailNotifier {
  private readonly appUrl: string;

  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.appUrl = config.get<string>('APP_PUBLIC_URL', 'http://localhost:4200');
  }

  async notify(
    event: OwnerBookingMailEvent,
    booking: BookingView,
    businessOrId: BusinessRecord | string,
  ): Promise<void> {
    const business =
      typeof businessOrId === 'string'
        ? await this.businesses.execute({ id: businessOrId })
        : businessOrId;

    if (!business) {
      return;
    }

    const owners = await this.accounts.find({
      where: {
        business_id: business.id,
        role: AccountRole.OWNER,
        email_verified_at: Not(IsNull()),
      },
      select: ['email'],
    });

    if (owners.length === 0) {
      return;
    }

    const { subject, html, text } = buildOwnerBookingMail(event, {
      booking,
      businessName: business.name,
      resourceLabel: resourceLabelFor(business.type),
      agendaUrl: `${this.appUrl}/admin/agenda`,
    });

    for (const owner of owners) {
      await this.mail.send({ to: owner.email, subject, html, text });
    }
  }
}
