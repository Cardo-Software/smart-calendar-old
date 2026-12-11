import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, LessThan, MoreThanOrEqual, Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ACTIVE_BOOKING_STATUSES,
  BookingEntity,
  BookingStatus,
  ClientEntity,
  ResourceEntity,
  ResourceScheduleEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { addDays, dayBounds, toInstant, weekdayOf } from '../../../common/time';
import {
  bookingSelect,
  toBookingView,
  type BookingRawRow,
} from '../../../bookings/support/booking-select';
import type {
  DashboardSummaryView,
  DayCounters,
  ResourceOccupancy,
  SetupChecklist,
  SummaryQuery,
} from '../../dto';
import { GetDashboardSummaryApi } from './get-summary.api';

const NEXT_BOOKINGS_LIMIT = 5;

@Injectable()
export class GetDashboardSummaryService extends GetDashboardSummaryApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
    @InjectRepository(ResourceScheduleEntity)
    private readonly schedules: Repository<ResourceScheduleEntity>,
    @InjectRepository(ResourceServiceEntity)
    private readonly links: Repository<ResourceServiceEntity>,
    @InjectRepository(ServiceEntity)
    private readonly services: Repository<ServiceEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    query: SummaryQuery,
  ): Promise<DashboardSummaryView> {
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    const businessId = business.id;
    const date = query.date ?? this.clock.currentDayIn(business.timezone);
    const now = this.clock.wallClockIn(business.timezone);
    const { start, endExclusive } = dayBounds(date);

    const dayBookings = await this.bookings.find({
      where: {
        business_id: businessId,
        starts_at: MoreThanOrEqual(start),
        ends_at: LessThan(endExclusive),
      },
      select: ['id', 'status', 'resource_id', 'starts_at', 'ends_at'],
    });

    const [upcomingWeek, nextRows, newClientsThisMonth, occupancy, setup] =
      await Promise.all([
        this.bookings.count({
          where: {
            business_id: businessId,
            status: In([...ACTIVE_BOOKING_STATUSES]),
            starts_at: MoreThanOrEqual(endExclusive),
            ends_at: LessThan(dayBounds(addDays(date, 7)).endExclusive),
          },
        }),
        bookingSelect(this.bookings.manager)
          .where('b.business_id = :businessId', { businessId })
          .andWhere('b.status IN (:...statuses)', {
            statuses: ACTIVE_BOOKING_STATUSES,
          })
          .andWhere('b.starts_at >= :now', { now })
          .orderBy('b.starts_at', 'ASC')
          .limit(NEXT_BOOKINGS_LIMIT)
          .getRawMany<BookingRawRow>(),
        this.clients.count({
          where: {
            business_id: businessId,
            created_at: MoreThanOrEqual(toInstant(`${date.slice(0, 7)}-01`, 0)),
          },
        }),
        this.occupancyFor(businessId, date, dayBookings),
        this.setupFor(businessId),
      ]);

    return {
      date,
      today: this.countersOf(dayBookings),
      upcomingWeek,
      nextBookings: nextRows.map(toBookingView),
      occupancy,
      newClientsThisMonth,
      setup,
    };
  }

  private countersOf(rows: readonly BookingEntity[]): DayCounters {
    const count = (status: BookingStatus) =>
      rows.filter((row) => row.status === status).length;

    return {
      total: rows.length,
      pending: count(BookingStatus.PENDING),
      confirmed: count(BookingStatus.CONFIRMED),
      cancelled: count(BookingStatus.CANCELLED),
      completed: count(BookingStatus.COMPLETED),
      noShow: count(BookingStatus.NO_SHOW),
    };
  }

  /** Minutos reservados vs. minutos de horario por recurso ese día. */
  private async occupancyFor(
    businessId: string,
    date: string,
    dayBookings: readonly BookingEntity[],
  ): Promise<ResourceOccupancy[]> {
    const resources = await this.resources.find({
      where: { business_id: businessId, archived_at: IsNull() },
      order: { name: 'ASC' },
      select: ['id', 'name'],
    });

    if (resources.length === 0) {
      return [];
    }

    const schedule = await this.schedules.find({
      where: {
        resource_id: In(resources.map((resource) => resource.id)),
        weekday: weekdayOf(date),
      },
    });

    return resources.map((resource) => ({
      resourceId: resource.id,
      resourceName: resource.name,
      bookedMinutes: dayBookings
        .filter(
          (row) =>
            row.resource_id === resource.id &&
            ACTIVE_BOOKING_STATUSES.includes(row.status),
        )
        .reduce(
          (sum, row) =>
            sum + (row.ends_at.getTime() - row.starts_at.getTime()) / 60_000,
          0,
        ),
      scheduledMinutes: schedule
        .filter((entry) => entry.resource_id === resource.id)
        .reduce(
          (sum, entry) => sum + (entry.end_minute - entry.start_minute),
          0,
        ),
    }));
  }

  private async setupFor(businessId: string): Promise<SetupChecklist> {
    const [hasResources, hasServices, resourceIds] = await Promise.all([
      this.resources.existsBy({
        business_id: businessId,
        archived_at: IsNull(),
      }),
      this.services.existsBy({
        business_id: businessId,
        archived_at: IsNull(),
      }),
      this.resources.find({
        where: { business_id: businessId, archived_at: IsNull() },
        select: ['id'],
      }),
    ]);

    const ids = resourceIds.map((resource) => resource.id);
    const [hasSchedule, hasLinkedServices] =
      ids.length === 0
        ? [false, false]
        : await Promise.all([
            this.schedules.existsBy({ resource_id: In(ids) }),
            this.links.existsBy({ resource_id: In(ids) }),
          ]);

    return { hasResources, hasServices, hasSchedule, hasLinkedServices };
  }
}
