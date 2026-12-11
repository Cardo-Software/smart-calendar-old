import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

import { IsCalendarDay, trim } from '../../common/validation';

/** Query de `GET .../resources/:id/availability`. */
export class AvailabilityQueryDto {
  @Transform(trim)
  @IsCalendarDay()
  date!: string;

  @IsUUID('4')
  serviceId!: string;

  /** Comensales; en restaurantes filtra las mesas sin capacidad suficiente. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  partySize?: number;
}
