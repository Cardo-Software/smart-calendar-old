import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import {
  ResourceEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../domain/smart_calendar/entities';
import {
  GetAvailabilityApi,
  type AvailabilitySlotView,
} from '../../availability';
import { ErrorCode, ResourceNotFoundException } from '../../common/exceptions';
import { PublicTableStatus } from '../dto';

export interface TableAvailabilityQuery {
  businessId: string;
  serviceId: string;
  date: string;
  partySize: number;
}

/** Qué mesas sirven ese día para el grupo y a qué horas está libre cada una. */
export interface TableAvailability {
  durationMinutes: number;
  /** Horas libres de cada mesa que sirve (ofrece el servicio y caben). */
  slotsByTable: Map<string, AvailabilitySlotView[]>;
}

export function fitsParty(
  table: Pick<ResourceEntity, 'capacity'>,
  partySize: number,
): boolean {
  return table.capacity === null || table.capacity >= partySize;
}

/** El estado de una mesa a la hora `time` (HH:MM). */
export function tableStatusAt(
  table: Pick<ResourceEntity, 'id' | 'capacity'>,
  availability: TableAvailability,
  partySize: number,
  time: string,
): PublicTableStatus {
  if (!fitsParty(table, partySize)) {
    return PublicTableStatus.TOO_SMALL;
  }

  // Sin entrada: no ofrece el servicio.
  const slots = availability.slotsByTable.get(table.id) ?? [];

  return slots.some((slot) => slot.startTime === time)
    ? PublicTableStatus.FREE
    : PublicTableStatus.UNAVAILABLE;
}

/**
 * Disponibilidad de todas las mesas a la vez. No calcula nada propio: pide
 * al cálculo de siempre las horas de cada mesa que sirve, así lo que se ve
 * libre es justo lo que después se deja reservar.
 */
@Injectable()
export class TableAvailabilityReader {
  constructor(
    @InjectRepository(ServiceEntity)
    private readonly services: Repository<ServiceEntity>,
    @InjectRepository(ResourceServiceEntity)
    private readonly links: Repository<ResourceServiceEntity>,
    private readonly availability: GetAvailabilityApi,
  ) {}

  async read(
    query: TableAvailabilityQuery,
    tables: readonly ResourceEntity[],
  ): Promise<TableAvailability> {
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

    const links = await this.links.find({
      where: { service_id: service.id },
    });
    const offered = new Set(links.map((link) => link.resource_id));
    const candidates = tables.filter(
      (table) => offered.has(table.id) && fitsParty(table, query.partySize),
    );

    const views = await Promise.all(
      candidates.map((table) =>
        this.availability.execute({
          businessId: query.businessId,
          resourceId: table.id,
          serviceId: service.id,
          date: query.date,
          partySize: query.partySize,
        }),
      ),
    );

    return {
      durationMinutes: service.duration_minutes,
      slotsByTable: new Map(
        views.map((view) => [view.resourceId, view.slots] as const),
      ),
    };
  }
}
