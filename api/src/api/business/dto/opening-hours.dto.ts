import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  Matches,
  Max,
  Min,
} from 'class-validator';

import { DAY_TIME_PATTERN } from '../../common/time';

/**
 * El horario del restaurante: una hora de apertura y una de cierre, iguales
 * todos los días que abre. Sin días, el restaurante queda cerrado.
 */
export class ReplaceOpeningHoursDto {
  /** 0 = domingo ... 6 = sábado. */
  @IsArray()
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weekdays!: number[];

  @Matches(DAY_TIME_PATTERN, { message: 'opensAt must be HH:MM' })
  opensAt!: string;

  @Matches(DAY_TIME_PATTERN, { message: 'closesAt must be HH:MM' })
  closesAt!: string;
}
