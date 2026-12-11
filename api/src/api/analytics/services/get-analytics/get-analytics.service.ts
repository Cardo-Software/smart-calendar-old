import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  BookingEntity,
  BusinessType,
  ResourceEntity,
  ResourceScheduleEntity,
  ServiceEntity,
  TableZoneEntity,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
  ValidationException,
} from '../../../common/exceptions';
import { addDays, dayBounds } from '../../../common/time';
import type { AnalyticsQuery, AnalyticsView } from '../../dto';
import {
  buildAnalytics,
  daysBetween,
  previousPeriod,
} from '../../support/build-analytics';
import { GetAnalyticsApi } from './get-analytics.api';

/** Un año, bisiesto incluido: más ya no cabe en una gráfica legible. */
const MAX_RANGE_DAYS = 366;
const DEFAULT_RANGE_DAYS = 30;

@Injectable()
export class GetAnalyticsService extends GetAnalyticsApi {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
    @InjectRepository(ResourceScheduleEntity)
    private readonly schedules: Repository<ResourceScheduleEntity>,
    @InjectRepository(ServiceEntity)
    private readonly services: Repository<ServiceEntity>,
    @InjectRepository(TableZoneEntity)
    private readonly zones: Repository<TableZoneEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    query: AnalyticsQuery,
  ): Promise<AnalyticsView> {
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    const to = query.to ?? this.clock.currentDayIn(business.timezone);
    const from = query.from ?? addDays(to, 1 - DEFAULT_RANGE_DAYS);

    if (to < from || daysBetween(from, to) > MAX_RANGE_DAYS) {
      throw new ValidationException(
        ErrorCode.INVALID_REQUEST,
        `El rango debe ir de menor a mayor y cubrir como máximo ${MAX_RANGE_DAYS} días.`,
        { from, to },
      );
    }

    const businessId = business.id;
    const previous = previousPeriod(from, to);

    const [bookings, resources, services, zones] = await Promise.all([
      this.bookings.find({
        where: {
          business_id: businessId,
          starts_at: Between(
            dayBounds(previous.from).start,
            // Between es inclusivo: el último milisegundo del día.
            new Date(dayBounds(to).endExclusive.getTime() - 1),
          ),
        },
        select: [
          'status',
          'resource_id',
          'service_id',
          'starts_at',
          'ends_at',
          'loyalty_reward',
        ],
      }),
      this.resources.find({
        where: { business_id: businessId },
        select: ['id', 'name', 'zone_id', 'archived_at'],
      }),
      this.services.find({
        where: { business_id: businessId },
        select: ['id', 'name', 'price'],
      }),
      this.zones.find({
        where: { business_id: businessId },
        select: ['id', 'name'],
      }),
    ]);

    const schedule =
      resources.length === 0
        ? []
        : await this.schedules.find({
            where: { resource_id: In(resources.map((row) => row.id)) },
          });

    return buildAnalytics({
      from,
      to,
      withRevenue: business.type !== BusinessType.RESTAURANT,
      bookings,
      resources,
      services,
      zones,
      schedule,
    });
  }
}
