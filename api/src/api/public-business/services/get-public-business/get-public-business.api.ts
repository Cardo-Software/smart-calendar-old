import type { PublicBusinessView } from '../../dto';

export abstract class GetPublicBusinessApi {
  abstract execute(slug: string): Promise<PublicBusinessView>;
}
