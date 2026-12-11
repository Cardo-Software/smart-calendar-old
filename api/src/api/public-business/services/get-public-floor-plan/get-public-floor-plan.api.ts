import type { PublicFloorPlanQueryDto, PublicFloorPlanView } from '../../dto';

/**
 * El plano del restaurante a la hora que eligió el cliente: cada mesa con su
 * estado (libre, no disponible o chica para el grupo). No dice quién reservó.
 */
export abstract class GetPublicFloorPlanApi {
  abstract execute(
    slug: string,
    query: PublicFloorPlanQueryDto,
  ): Promise<PublicFloorPlanView>;
}
