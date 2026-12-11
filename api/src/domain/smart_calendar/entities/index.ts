/**
 * Barrel explícito de entidades: la ÚNICA lista que recibe DatabaseModule.
 * Nueva entidad => añadirla aquí (nunca glob sobre __dirname).
 */
import { AccountEntity } from './account/account.entity';
import { AuthOtpEntity } from './auth-otp/auth-otp.entity';
import { AuthSessionEntity } from './auth-session/auth-session.entity';
import { BookingEntity } from './booking/booking.entity';
import { BusinessEntity } from './business/business.entity';
import { ClientAssistantMessageEntity } from './client-assistant-message/client-assistant-message.entity';
import { ClientEntity } from './client/client.entity';
import { FloorElementEntity } from './floor-element/floor-element.entity';
import { ResourcePortfolioItemEntity } from './resource-portfolio-item/resource-portfolio-item.entity';
import { ResourceScheduleEntity } from './resource-schedule/resource-schedule.entity';
import { ResourceServiceEntity } from './resource-service/resource-service.entity';
import { ResourceEntity } from './resource/resource.entity';
import { ServiceEntity } from './service/service.entity';
import { TableZoneEntity } from './table-zone/table-zone.entity';

export const SMART_CALENDAR_ENTITIES = [
  BusinessEntity,
  AccountEntity,
  AuthSessionEntity,
  AuthOtpEntity,
  ClientEntity,
  TableZoneEntity,
  ResourceEntity,
  FloorElementEntity,
  ResourcePortfolioItemEntity,
  ResourceScheduleEntity,
  ServiceEntity,
  ResourceServiceEntity,
  BookingEntity,
  ClientAssistantMessageEntity,
];

export * from './account/account.entity';
export * from './account/account.interface';
export * from './auth-otp/auth-otp.entity';
export * from './auth-otp/auth-otp.interface';
export * from './auth-session/auth-session.entity';
export * from './auth-session/auth-session.interface';
export * from './booking/booking.entity';
export * from './booking/booking.interface';
export * from './business/business.entity';
export * from './business/business.interface';
export * from './client-assistant-message/client-assistant-message.entity';
export * from './client-assistant-message/client-assistant-message.interface';
export * from './client/client.entity';
export * from './client/client.interface';
export * from './floor-element/floor-element.entity';
export * from './floor-element/floor-element.interface';
export * from './resource-portfolio-item/resource-portfolio-item.entity';
export * from './resource-portfolio-item/resource-portfolio-item.interface';
export * from './resource-schedule/resource-schedule.entity';
export * from './resource-schedule/resource-schedule.interface';
export * from './resource-service/resource-service.entity';
export * from './resource-service/resource-service.interface';
export * from './resource/resource.entity';
export * from './resource/resource.interface';
export * from './service/service.entity';
export * from './service/service.interface';
export * from './table-zone/table-zone.entity';
export * from './table-zone/table-zone.interface';
