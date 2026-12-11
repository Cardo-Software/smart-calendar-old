import { EntityManager, SelectQueryBuilder } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../domain/common/transformers';
import {
  BookingEntity,
  ClientEntity,
  ResourceEntity,
  ServiceEntity,
  type BookingStatus,
  type ResourceKind,
} from '../../../domain/smart_calendar/entities';
import { formatDayTime, minuteOfDay, toCalendarDay } from '../../common/time';
import type { BookingView } from '../dto/booking.view';

/** Fila cruda del SELECT compartido; los alias son estables (CQ-4). */
export interface BookingRawRow {
  b_id: string;
  b_status: BookingStatus;
  b_starts_at: Date | string;
  b_ends_at: Date | string;
  b_party_size: number | null;
  b_notes: string | null;
  b_loyalty_reward: number | string | boolean;
  b_reminder_sent_at: Date | string | null;
  c_id: string;
  c_name: string;
  c_phone: string;
  c_email: string | null;
  c_email_verified_at: Date | string | null;
  r_id: string;
  r_name: string;
  r_kind: ResourceKind;
  s_id: string;
  s_name: string;
  s_duration_minutes: number;
  s_price: string | number | null;
}

/**
 * SELECT compartido de reservas con cliente, recurso y servicio. Quien lo
 * use añade sus `where` con parámetros nombrados y termina en `getRawMany`.
 */
export function bookingSelect(
  manager: EntityManager,
): SelectQueryBuilder<BookingEntity> {
  return manager
    .createQueryBuilder(BookingEntity, 'b')
    .innerJoin(ClientEntity, 'c', 'c.id = b.client_id')
    .innerJoin(ResourceEntity, 'r', 'r.id = b.resource_id')
    .innerJoin(ServiceEntity, 's', 's.id = b.service_id')
    .select('b.id', 'b_id')
    .addSelect('b.status', 'b_status')
    .addSelect('b.starts_at', 'b_starts_at')
    .addSelect('b.ends_at', 'b_ends_at')
    .addSelect('b.party_size', 'b_party_size')
    .addSelect('b.notes', 'b_notes')
    .addSelect('b.loyalty_reward', 'b_loyalty_reward')
    .addSelect('b.reminder_sent_at', 'b_reminder_sent_at')
    .addSelect('c.id', 'c_id')
    .addSelect('c.name', 'c_name')
    .addSelect('c.phone', 'c_phone')
    .addSelect('c.email', 'c_email')
    .addSelect('c.email_verified_at', 'c_email_verified_at')
    .addSelect('r.id', 'r_id')
    .addSelect('r.name', 'r_name')
    .addSelect('r.kind', 'r_kind')
    .addSelect('s.id', 's_id')
    .addSelect('s.name', 's_name')
    .addSelect('s.duration_minutes', 's_duration_minutes')
    .addSelect('s.price', 's_price');
}

function asDate(value: Date | string): Date {
  return UtcDateTimeTransformer.from(value) as Date;
}

export function toBookingView(row: BookingRawRow): BookingView {
  const startsAt = asDate(row.b_starts_at);
  const endsAt = asDate(row.b_ends_at);
  const reminder =
    row.b_reminder_sent_at === null ? null : asDate(row.b_reminder_sent_at);

  return {
    id: row.b_id,
    status: row.b_status,
    date: toCalendarDay(startsAt),
    startTime: formatDayTime(minuteOfDay(startsAt)),
    // Una reserva que acaba a medianoche se muestra como 24:00 -> 00:00.
    endTime: formatDayTime(minuteOfDay(endsAt)),
    partySize: row.b_party_size,
    notes: row.b_notes,
    // El driver devuelve el TINYINT como número (o texto, según la versión).
    loyaltyReward: Number(row.b_loyalty_reward) === 1,
    client: {
      id: row.c_id,
      name: row.c_name,
      phone: row.c_phone,
      email: row.c_email,
      emailVerified: !!row.c_email && !!row.c_email_verified_at,
    },
    resource: { id: row.r_id, name: row.r_name, kind: row.r_kind },
    service: {
      id: row.s_id,
      name: row.s_name,
      durationMinutes: Number(row.s_duration_minutes),
      price: row.s_price === null ? null : Number(row.s_price),
    },
    reminderSentAt: reminder ? reminder.toISOString() : null,
  };
}

/** Una reserva por id dentro del tenant, ya como vista; null si no existe. */
export async function findBookingView(
  manager: EntityManager,
  businessId: string,
  bookingId: string,
): Promise<BookingView | null> {
  const row = await bookingSelect(manager)
    .where('b.id = :bookingId', { bookingId })
    .andWhere('b.business_id = :businessId', { businessId })
    .getRawOne<BookingRawRow>();

  return row ? toBookingView(row) : null;
}
