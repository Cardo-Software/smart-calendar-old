import type { BusinessEntity } from '../../entities';
import type { BusinessRecord } from './business.record';

export function toBusinessRecord(entity: BusinessEntity): BusinessRecord {
  return {
    id: entity.id,
    slug: entity.slug,
    name: entity.name,
    type: entity.type,
    timezone: entity.timezone,
    address: entity.address,
    phone: entity.phone,
    contactEmail: entity.contact_email,
    photo: entity.photo,
    headline: entity.headline,
    description: entity.description,
    googleReviewUrl: entity.google_review_url,
    remindersEnabled: entity.reminders_enabled,
    reminderHoursBefore: entity.reminder_hours_before,
  };
}
