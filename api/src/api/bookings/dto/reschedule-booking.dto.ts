import { Transform } from 'class-transformer';
import { IsOptional, IsUUID, Matches } from 'class-validator';

import { DAY_TIME_PATTERN } from '../../common/time';
import { IsCalendarDay, trim } from '../../common/validation';

export class RescheduleBookingDto {
  @Transform(trim)
  @IsCalendarDay()
  date!: string;

  @Matches(DAY_TIME_PATTERN, { message: 'startTime must be HH:MM' })
  startTime!: string;

  /** Reasignar a otro recurso (sólo mostrador). */
  @IsOptional()
  @IsUUID('4')
  resourceId?: string;

  /** Cambiar el servicio (sólo mostrador). */
  @IsOptional()
  @IsUUID('4')
  serviceId?: string;
}
