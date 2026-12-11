import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ACTIVE_BOOKING_STATUSES,
  BookingEntity,
  BusinessType,
  ResourceEntity,
  ResourceKind,
  ResourceScheduleEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import {
  BusinessRuleException,
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import {
  MINUTES_PER_DAY,
  dayBounds,
  formatDayTime,
  minuteOfDay,
  weekdayOf,
} from '../../../common/time';
import type { AvailabilityView } from '../../dto';
import {
  availableStartMinutes,
  type Interval,
} from '../../support/slot-calculator';
import {
  GetAvailabilityApi,
  GetAvailabilityQuery,
} from './get-availability.api';

/** Rejilla mínima para "a partir de ahora". */
const TODAY_GRID_MINUTES = 15;

@Injectable()
export class GetAvailabilityService extends GetAvailabilityApi {
  constructor(
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
    @InjectRepository(ServiceEntity)
    private readonly services: Repository<ServiceEntity>,
    @InjectRepository(ResourceServiceEntity)
    private readonly links: Repository<ResourceServiceEntity>,
    @InjectRepository(ResourceScheduleEntity)
    private readonly schedules: Repository<ResourceScheduleEntity>,
    @InjectRepository(BookingEntity)
    private readonly bookings: Repository<BookingEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(query: GetAvailabilityQuery): Promise<AvailabilityView> {
    const business = await this.businesses.execute({ id: query.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    const resource = await this.findResource(query);
    const service = await this.findService(query);
    await this.assertOffered(resource.id, service.id);

    if (business.type === BusinessType.RESTAURANT) {
      this.assertCapacity(resource, query.partySize);
    }

    const windows = await this.windowsFor(resource.id, weekdayOf(query.date));
    const busy = await this.busyIntervals(
      resource.id,
      query.date,
      query.excludeBookingId,
    );

    const starts = availableStartMinutes(
      windows,
      busy,
      service.duration_minutes,
      this.earliestMinute(query.date, business.timezone),
    );

    return {
      date: query.date,
      resourceId: resource.id,
      serviceId: service.id,
      durationMinutes: service.duration_minutes,
      slots: starts.map((startMinute) => ({
        startTime: formatDayTime(startMinute),
        endTime: formatDayTime(startMinute + service.duration_minutes),
      })),
    };
  }

  private async findResource(
    query: GetAvailabilityQuery,
  ): Promise<ResourceEntity> {
    const resource = await this.resources.findOne({
      where: {
        id: query.resourceId,
        business_id: query.businessId,
        archived_at: IsNull(),
      },
    });

    if (!resource) {
      throw new ResourceNotFoundException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'El recurso no existe.',
        { resourceId: query.resourceId },
      );
    }

    return resource;
  }

  private async findService(
    query: GetAvailabilityQuery,
  ): Promise<ServiceEntity> {
    const service = await this.services.findOne({
      where: {
        id: query.serviceId,
        business_id: query.businessId,
        archived_at: IsNull(),
      },
    });

    if (!service) {
      throw new ResourceNotFoundException(
        ErrorCode.SERVICE_NOT_FOUND,
        'El servicio no existe.',
        { serviceId: query.serviceId },
      );
    }

    return service;
  }

  private async assertOffered(
    resourceId: string,
    serviceId: string,
  ): Promise<void> {
    if (
      !(await this.links.existsBy({
        resource_id: resourceId,
        service_id: serviceId,
      }))
    ) {
      throw new BusinessRuleException(
        ErrorCode.RESOURCE_DOES_NOT_OFFER_SERVICE,
        'Ese servicio no está disponible con este recurso.',
        { resourceId, serviceId },
      );
    }
  }

  /** Una mesa sólo sirve si caben los comensales. */
  private assertCapacity(
    resource: ResourceEntity,
    partySize: number | undefined,
  ): void {
    if (resource.kind === ResourceKind.STAFF || partySize === undefined) {
      return;
    }

    if (resource.capacity !== null && partySize > resource.capacity) {
      throw new BusinessRuleException(
        ErrorCode.PARTY_SIZE_EXCEEDS_CAPACITY,
        'La mesa no tiene capacidad para tantas personas.',
        { partySize, capacity: resource.capacity },
      );
    }
  }

  private async windowsFor(
    resourceId: string,
    weekday: number,
  ): Promise<Interval[]> {
    const rows = await this.schedules.find({
      where: { resource_id: resourceId, weekday },
    });

    return rows.map((row) => ({
      startMinute: row.start_minute,
      endMinute: row.end_minute,
    }));
  }

  /** Tramos ocupados por reservas vivas ese día (dos tramos se solapan si
   *  cada uno empieza antes de que acabe el otro). */
  private async busyIntervals(
    resourceId: string,
    date: string,
    excludeBookingId: string | undefined,
  ): Promise<Interval[]> {
    const { start, endExclusive } = dayBounds(date);
    const rows = await this.bookings.find({
      where: {
        resource_id: resourceId,
        status: In([...ACTIVE_BOOKING_STATUSES]),
        starts_at: LessThan(endExclusive),
        ends_at: MoreThan(start),
        ...(excludeBookingId ? { id: Not(excludeBookingId) } : {}),
      },
      select: ['starts_at', 'ends_at'],
    });

    return rows.map((row) => ({
      startMinute: row.starts_at < start ? 0 : minuteOfDay(row.starts_at),
      endMinute:
        row.ends_at >= endExclusive
          ? MINUTES_PER_DAY
          : minuteOfDay(row.ends_at),
    }));
  }

  /**
   * Hoy, a partir de la hora actual del negocio redondeada al siguiente
   * cuarto de hora (una hora "17:11" no es reservable en la práctica); un
   * día pasado no ofrece nada; el futuro, desde el principio de la jornada.
   */
  private earliestMinute(date: string, timezone: string): number {
    const today = this.clock.currentDayIn(timezone);

    if (date === today) {
      const now = this.clock.currentMinuteOfDayIn(timezone);

      return Math.ceil(now / TODAY_GRID_MINUTES) * TODAY_GRID_MINUTES;
    }

    return date < today ? MINUTES_PER_DAY : 0;
  }
}
