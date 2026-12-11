import type {
  BusinessRecord,
  GetBusinessBySlugAdapterApi,
} from '../../../domain/smart_calendar/adapters/business';
import { ErrorCode, ResourceNotFoundException } from '../../common/exceptions';

/** Slug -> negocio, o 404. Toda ruta pública empieza aquí. */
export async function resolveBusiness(
  businesses: GetBusinessBySlugAdapterApi,
  slug: string,
): Promise<BusinessRecord> {
  const business = await businesses.execute({ slug });

  if (!business) {
    throw new ResourceNotFoundException(
      ErrorCode.BUSINESS_NOT_FOUND,
      'El negocio no existe.',
      { slug },
    );
  }

  return business;
}
