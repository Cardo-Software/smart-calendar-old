import { Transform } from 'class-transformer';
import { IsOptional, IsUUID } from 'class-validator';

import { IsCalendarDay, trim } from '../../common/validation';

/** Agenda de un día; sin recurso, la de todos. */
export class DayBookingsQuery {
  @Transform(trim)
  @IsCalendarDay()
  date!: string;

  @IsOptional()
  @IsUUID('4')
  resourceId?: string;
}
