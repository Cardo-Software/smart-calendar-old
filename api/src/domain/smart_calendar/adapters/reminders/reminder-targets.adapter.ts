import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import {
  ACTIVE_BOOKING_STATUSES,
  BookingEntity,
  BusinessEntity,
  ClientEntity,
  ResourceEntity,
  ServiceEntity,
  type BookingStatus,
  type BusinessType,
} from '../../entities';
import { ReminderTargetsApi } from './reminder-targets.adapter.api';
import type { ReminderTarget } from './reminder.records';

/**
 * Margen sobre la ventana de cada negocio: la hora de pared de un negocio
 * puede ir hasta 14 h por delante del UTC real.
 */
const TIMEZONE_MARGIN_HOURS = 14;

interface ReminderRawRow {
  booking_id: string;
  status: BookingStatus;
  starts_at: Date | string;
  ends_at: Date | string;
  party_size: number | null;
  client_id: string;
  client_name: string;
  client_email: string | null;
  client_email_verified_at: Date | string | null;
  resource_id: string;
  resource_name: string;
  service_id: string;
  service_name: string;
  business_id: string;
  business_slug: string;
  business_name: string;
  business_type: BusinessType;
  business_timezone: string;
  reminder_hours_before: number;
}

@Injectable()
export class ReminderTargetsAdapter extends ReminderTargetsApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
  ) {
    super();
  }

  async candidates(now: Date): Promise<ReminderTarget[]> {
    const rows = await this.bookings
      .createQueryBuilder('b')
      .innerJoin(BusinessEntity, 'biz', 'biz.id = b.business_id')
      .innerJoin(ClientEntity, 'c', 'c.id = b.client_id')
      .innerJoin(ResourceEntity, 'r', 'r.id = b.resource_id')
      .innerJoin(ServiceEntity, 's', 's.id = b.service_id')
      .select('b.id', 'booking_id')
      .addSelect('b.status', 'status')
      .addSelect('b.starts_at', 'starts_at')
      .addSelect('b.ends_at', 'ends_at')
      .addSelect('b.party_size', 'party_size')
      .addSelect('c.id', 'client_id')
      .addSelect('c.name', 'client_name')
      .addSelect('c.email', 'client_email')
      .addSelect('c.email_verified_at', 'client_email_verified_at')
      .addSelect('r.id', 'resource_id')
      .addSelect('r.name', 'resource_name')
      .addSelect('s.id', 'service_id')
      .addSelect('s.name', 'service_name')
      .addSelect('biz.id', 'business_id')
      .addSelect('biz.slug', 'business_slug')
      .addSelect('biz.name', 'business_name')
      .addSelect('biz.type', 'business_type')
      .addSelect('biz.timezone', 'business_timezone')
      .addSelect('biz.reminder_hours_before', 'reminder_hours_before')
      .where('biz.reminders_enabled = 1')
      .andWhere('b.reminder_sent_at IS NULL')
      .andWhere('b.status IN (:...statuses)', {
        statuses: ACTIVE_BOOKING_STATUSES,
      })
      .andWhere(
        'b.starts_at <= DATE_ADD(:now, INTERVAL biz.reminder_hours_before + :margin HOUR)',
        { now, margin: TIMEZONE_MARGIN_HOURS },
      )
      .orderBy('b.starts_at', 'ASC')
      .getRawMany<ReminderRawRow>();

    return rows.map((row) => this.toTarget(row));
  }

  private toTarget(row: ReminderRawRow): ReminderTarget {
    return {
      bookingId: row.booking_id,
      status: row.status,
      startsAt: UtcDateTimeTransformer.from(row.starts_at) as Date,
      endsAt: UtcDateTimeTransformer.from(row.ends_at) as Date,
      partySize: row.party_size,
      client: {
        id: row.client_id,
        name: row.client_name,
        email: row.client_email,
        emailVerified: !!row.client_email && !!row.client_email_verified_at,
      },
      resource: { id: row.resource_id, name: row.resource_name },
      service: { id: row.service_id, name: row.service_name },
      business: {
        id: row.business_id,
        slug: row.business_slug,
        name: row.business_name,
        type: row.business_type,
        timezone: row.business_timezone,
        reminderHoursBefore: Number(row.reminder_hours_before),
      },
    };
  }
}
