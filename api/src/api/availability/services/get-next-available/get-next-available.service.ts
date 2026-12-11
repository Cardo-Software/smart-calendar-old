import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import { addDays } from '../../../common/time';
import type { NextAvailableSlotView } from '../../dto';
import { GetAvailabilityApi } from '../get-availability/get-availability.api';
import {
  GetNextAvailableQuery,
  GetNextAvailableSlotApi,
} from './get-next-available.api';

/** Cuántos días hacia adelante se buscan huecos antes de rendirse. */
const SEARCH_WINDOW_DAYS = 14;

@Injectable()
export class GetNextAvailableSlotService extends GetNextAvailableSlotApi {
  constructor(
    @InjectRepository(ServiceEntity)
    private readonly services: Repository<ServiceEntity>,
    @InjectRepository(ResourceServiceEntity)
    private readonly links: Repository<ResourceServiceEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly availability: GetAvailabilityApi,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    query: GetNextAvailableQuery,
  ): Promise<NextAvailableSlotView | null> {
    const business = await this.businesses.execute({ id: query.businessId });
    const service = await this.resolveService(query);

    if (!business || !service) {
      return null;
    }

    const today = this.clock.currentDayIn(business.timezone);

    for (let offset = 0; offset < SEARCH_WINDOW_DAYS; offset += 1) {
      const date = addDays(today, offset);

      // Best-effort: un recurso o servicio que dejó de existir a mitad de la
      // búsqueda no debe tumbar la tarjeta pública, sólo dejarla sin dato.
      const availability = await this.availability
        .execute({
          businessId: query.businessId,
          resourceId: query.resourceId,
          serviceId: service.id,
          date,
        })
        .catch(() => null);

      const [slot] = availability?.slots ?? [];

      if (slot) {
        return {
          date,
          startTime: slot.startTime,
          serviceId: service.id,
          serviceName: service.name,
        };
      }
    }

    return null;
  }

  private async resolveService(
    query: GetNextAvailableQuery,
  ): Promise<ServiceEntity | null> {
    if (query.serviceId) {
      return this.services.findOne({
        where: {
          id: query.serviceId,
          business_id: query.businessId,
          archived_at: IsNull(),
        },
      });
    }

    const links = await this.links.find({
      where: { resource_id: query.resourceId },
    });

    if (links.length === 0) {
      return null;
    }

    // El más corto: es el que antes encuentra hueco y el mejor "desde".
    return this.services.findOne({
      where: links.map((link) => ({
        id: link.service_id,
        business_id: query.businessId,
        archived_at: IsNull(),
      })),
      order: { duration_minutes: 'ASC' },
    });
  }
}
