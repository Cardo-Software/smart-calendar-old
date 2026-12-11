import { Transform } from 'class-transformer';
import { IsOptional } from 'class-validator';

import { IsCalendarDay, trim } from '../../common/validation';

/** Período a analizar, [from, to] inclusivo; por defecto, los últimos 30 días. */
export class AnalyticsQuery {
  @Transform(trim)
  @IsOptional()
  @IsCalendarDay()
  from?: string;

  @Transform(trim)
  @IsOptional()
  @IsCalendarDay()
  to?: string;
}
