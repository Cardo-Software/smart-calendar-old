import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ResourceEntity,
  ResourceKind,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import { ClaudeService } from '../../../../providers/claude';
import { loadZoneRefs } from '../../../resources/support/zone-lookup';
import type { PublicBusinessView } from '../../dto';
import { resolveBusiness } from '../../support/resolve-business';
import { GetPublicBusinessApi } from './get-public-business.api';

@Injectable()
export class GetPublicBusinessService extends GetPublicBusinessApi {
  constructor(
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
    @InjectRepository(ServiceEntity)
    private readonly services: Repository<ServiceEntity>,
    @InjectRepository(ResourceServiceEntity)
    private readonly links: Repository<ResourceServiceEntity>,
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly claude: ClaudeService,
  ) {
    super();
  }

  async execute(slug: string): Promise<PublicBusinessView> {
    const business = await resolveBusiness(this.businesses, slug);

    const [resources, services, zones] = await Promise.all([
      this.resources.find({
        where: { business_id: business.id, archived_at: IsNull() },
        order: { name: 'ASC' },
      }),
      this.services.find({
        where: { business_id: business.id, archived_at: IsNull() },
        order: { name: 'ASC' },
      }),
      loadZoneRefs(this.resources.manager, business.id),
    ]);

    const links =
      resources.length === 0
        ? []
        : await this.links.find({
            where: {
              resource_id: In(resources.map((resource) => resource.id)),
            },
          });

    const activeServiceIds = new Set(services.map((service) => service.id));

    return {
      id: business.id,
      slug: business.slug,
      name: business.name,
      type: business.type,
      timezone: business.timezone,
      address: business.address,
      phone: business.phone,
      photo: business.photo,
      headline: business.headline,
      description: business.description,
      googleReviewUrl: business.googleReviewUrl,
      hasFloorPlan: resources.some(
        (resource) =>
          resource.kind === ResourceKind.TABLE && resource.plan_x !== null,
      ),
      assistantAvailable: this.claude.available,
      resources: resources.map((resource) => ({
        id: resource.id,
        name: resource.name,
        kind: resource.kind,
        description: resource.description,
        photo: resource.photo,
        capacity: resource.capacity,
        zone: resource.zone_id
          ? (zones.get(resource.zone_id)?.name ?? null)
          : null,
        serviceIds: links
          .filter(
            (link) =>
              link.resource_id === resource.id &&
              activeServiceIds.has(link.service_id),
          )
          .map((link) => link.service_id),
      })),
      services: services.map((service) => ({
        id: service.id,
        name: service.name,
        durationMinutes: service.duration_minutes,
        price: service.price,
        loyaltyVisits: service.loyalty_visits,
      })),
    };
  }
}
