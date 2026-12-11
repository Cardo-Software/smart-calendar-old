import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { DAY_TIME_PATTERN } from '../../common/time';

export class ScheduleEntryDto {
  /** 0 = domingo ... 6 = sábado. */
  @IsInt()
  @Min(0)
  @Max(6)
  weekday!: number;

  @Matches(DAY_TIME_PATTERN, { message: 'startTime must be HH:MM' })
  startTime!: string;

  @Matches(DAY_TIME_PATTERN, { message: 'endTime must be HH:MM' })
  endTime!: string;
}

/** Sustituye la semana completa; una lista vacía deja al recurso sin horario. */
export class ReplaceScheduleDto {
  @IsArray()
  @ArrayMaxSize(7 * 6)
  @ValidateNested({ each: true })
  @Type(() => ScheduleEntryDto)
  entries!: ScheduleEntryDto[];
}
