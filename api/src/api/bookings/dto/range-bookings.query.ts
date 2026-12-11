import { Transform } from 'class-transformer';
import { IsOptional, IsUUID } from 'class-validator';

import { IsCalendarDay, trim } from '../../common/validation';

/** Vista de semana: [from, to] inclusivo, máximo 31 días. */
export class RangeBookingsQuery {
  @Transform(trim)
  @IsCalendarDay()
  from!: string;

  @Transform(trim)
  @IsCalendarDay()
  to!: string;

  @IsOptional()
  @IsUUID('4')
  resourceId?: string;
}
