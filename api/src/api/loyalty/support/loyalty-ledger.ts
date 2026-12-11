import { EntityManager, In, IsNull, MoreThanOrEqual, Not } from 'typeorm';

import {
  ACTIVE_BOOKING_STATUSES,
  BookingEntity,
  BusinessEntity,
  ClientEntity,
  ServiceEntity,
} from '../../../domain/smart_calendar/entities';
import {
  formatDayTime,
  minuteOfDay,
  toCalendarDay,
  wallClockAt,
} from '../../common/time';
import type { LoyaltyCardView } from '../dto/loyalty-card.view';
import { tallyLoyalty, type LoyaltyVisit } from './loyalty-tally';

function toLoyaltyVisit(
  booking: Pick<BookingEntity, 'status' | 'loyalty_reward' | 'cancelled_by'>,
): LoyaltyVisit {
  return {
    status: booking.status,
    reward: booking.loyalty_reward,
    cancelledBy: booking.cancelled_by,
  };
}

/**
 * Reparte los premios ganados de la tarjeta de un cliente en un servicio:
 * mientras queden, su próxima cita activa sin premio pasa a ser la gratis.
 *
 * Se llama dentro de la transacción de cada escritura de una reserva (crear,
 * cambiar de estado, reagendar). Bloquea la fila del cliente para que dos
 * reservas simultáneas no se lleven el mismo premio.
 */
export async function settleLoyalty(
  manager: EntityManager,
  clientId: string,
  serviceId: string,
  now: Date,
): Promise<void> {
  const service = await manager.findOne(ServiceEntity, {
    where: { id: serviceId },
    select: ['id', 'business_id', 'loyalty_visits', 'loyalty_since'],
  });

  if (!service?.loyalty_visits || !service.loyalty_since) {
    return;
  }

  await manager.findOne(ClientEntity, {
    where: { id: clientId },
    select: ['id'],
    lock: { mode: 'pessimistic_write' },
  });

  const bookings = await manager.find(BookingEntity, {
    where: {
      client_id: clientId,
      service_id: serviceId,
      starts_at: MoreThanOrEqual(service.loyalty_since),
    },
    select: [
      'id',
      'status',
      'loyalty_reward',
      'cancelled_by',
      'starts_at',
      'ends_at',
    ],
    order: { starts_at: 'ASC' },
  });

  const { available } = tallyLoyalty(
    service.loyalty_visits,
    bookings.map(toLoyaltyVisit),
  );

  if (available === 0) {
    return;
  }

  const business = await manager.findOne(BusinessEntity, {
    where: { id: service.business_id },
    select: ['id', 'timezone'],
  });
  const wallClock = wallClockAt(now, business?.timezone ?? 'UTC');

  // Sólo citas por venir: una pendiente vieja que nadie cerró no debe
  // quedarse con el premio de la siguiente visita de verdad.
  const ids = bookings
    .filter(
      (booking) =>
        !booking.loyalty_reward &&
        ACTIVE_BOOKING_STATUSES.includes(booking.status) &&
        booking.ends_at > wallClock,
    )
    .slice(0, available)
    .map((booking) => booking.id);

  if (ids.length > 0) {
    await manager.update(
      BookingEntity,
      { id: In(ids) },
      { loyalty_reward: true },
    );
  }
}

/** Las tarjetas de un cliente: una por cada servicio con promoción activa. */
export async function loyaltyCards(
  manager: EntityManager,
  businessId: string,
  clientId: string,
): Promise<LoyaltyCardView[]> {
  const services = await manager.find(ServiceEntity, {
    where: {
      business_id: businessId,
      archived_at: IsNull(),
      loyalty_visits: Not(IsNull()),
    },
    select: ['id', 'name', 'loyalty_visits', 'loyalty_since'],
    order: { name: 'ASC' },
  });

  if (services.length === 0) {
    return [];
  }

  const bookings = await manager.find(BookingEntity, {
    where: {
      business_id: businessId,
      client_id: clientId,
      service_id: In(services.map((service) => service.id)),
    },
    select: [
      'id',
      'service_id',
      'status',
      'loyalty_reward',
      'cancelled_by',
      'starts_at',
    ],
    order: { starts_at: 'ASC' },
  });

  return services.map((service) => {
    const visitsRequired = service.loyalty_visits as number;
    const since = service.loyalty_since ?? new Date(0);
    const visits = bookings.filter(
      (booking) =>
        booking.service_id === service.id && booking.starts_at >= since,
    );
    const tally = tallyLoyalty(visitsRequired, visits.map(toLoyaltyVisit));
    const rewardBooking = visits.find(
      (booking) =>
        booking.loyalty_reward &&
        ACTIVE_BOOKING_STATUSES.includes(booking.status),
    );

    return {
      serviceId: service.id,
      serviceName: service.name,
      visitsRequired,
      stamps: tally.stamps,
      rewardsAvailable: tally.available,
      lastChance: tally.lastChance,
      rewardBooking: rewardBooking
        ? {
            id: rewardBooking.id,
            date: toCalendarDay(rewardBooking.starts_at),
            startTime: formatDayTime(minuteOfDay(rewardBooking.starts_at)),
          }
        : null,
    };
  });
}
