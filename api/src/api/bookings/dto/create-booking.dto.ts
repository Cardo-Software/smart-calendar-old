import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { DAY_TIME_PATTERN } from '../../common/time';
import { IsCalendarDay, emptyToNull, trim } from '../../common/validation';

export class CreateBookingDto {
  /** Obligatorio desde mostrador; el cliente reserva para sí mismo. */
  @IsOptional()
  @IsUUID('4')
  clientId?: string;

  @IsUUID('4')
  resourceId!: string;

  @IsUUID('4')
  serviceId!: string;

  @Transform(trim)
  @IsCalendarDay()
  date!: string;

  @Matches(DAY_TIME_PATTERN, { message: 'startTime must be HH:MM' })
  startTime!: string;

  /** Comensales; obligatorio en restaurantes (lo exige el caso de uso). */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  partySize?: number;

  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}
