import { Transform, Type } from 'class-transformer';
import { IsInt, IsUUID, Matches, Max, Min } from 'class-validator';

import { DAY_TIME_PATTERN } from '../../common/time';
import { IsCalendarDay, trim } from '../../common/validation';

/** Query de `GET /public/:slug/table-slots`. */
export class TableSlotsQueryDto {
  @Transform(trim)
  @IsCalendarDay()
  date!: string;

  @IsUUID('4')
  serviceId!: string;

  /** Comensales: sólo cuentan las mesas donde caben. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  partySize!: number;
}

/** Query de `GET /public/:slug/floor-plan`: la hora ya elegida. */
export class PublicFloorPlanQueryDto extends TableSlotsQueryDto {
  @Transform(trim)
  @Matches(DAY_TIME_PATTERN, { message: 'time must be HH:MM' })
  time!: string;
}
