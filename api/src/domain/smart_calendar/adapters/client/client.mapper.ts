import type { ClientEntity } from '../../entities';
import type { ClientCredentialsRecord, ClientRecord } from './client.record';

export function toClientRecord(entity: ClientEntity): ClientRecord {
  return {
    id: entity.id,
    businessId: entity.business_id,
    name: entity.name,
    phone: entity.phone,
    email: entity.email,
    hasAccess: entity.registered_at !== null && entity.deleted_at === null,
    hasPassword: entity.password_hash !== null,
    emailVerified: !!entity.email && !!entity.email_verified_at,
  };
}

export function toClientCredentialsRecord(
  entity: ClientEntity,
): ClientCredentialsRecord {
  return { ...toClientRecord(entity), passwordHash: entity.password_hash };
}
