import { Transform } from 'class-transformer';
import { IsOptional } from 'class-validator';

import { IsCalendarDay, trim } from '../../common/validation';

export class SummaryQuery {
  /** Día a resumir; por defecto, hoy en la zona del negocio. */
  @Transform(trim)
  @IsOptional()
  @IsCalendarDay()
  date?: string;
}
