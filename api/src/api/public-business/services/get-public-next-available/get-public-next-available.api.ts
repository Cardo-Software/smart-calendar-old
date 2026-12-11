import type { NextAvailableSlotView } from '../../../availability';

export abstract class GetPublicNextAvailableApi {
  abstract execute(
    slug: string,
    resourceId: string,
    serviceId?: string,
  ): Promise<NextAvailableSlotView | null>;
}
