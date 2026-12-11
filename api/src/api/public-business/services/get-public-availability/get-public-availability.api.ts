import type {
  AvailabilityQueryDto,
  AvailabilityView,
} from '../../../availability';

export abstract class GetPublicAvailabilityApi {
  abstract execute(
    slug: string,
    resourceId: string,
    query: AvailabilityQueryDto,
  ): Promise<AvailabilityView>;
}
