import { Transform } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

import { emptyToNull, trim } from '../../common/validation';
import { LOYALTY_VISITS_MAX, LOYALTY_VISITS_MIN } from './create-service.dto';

export class UpdateServiceDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes?: number;

  @Transform(emptyToNull)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price?: number | null;

  /** Tarjeta de sellos: cada N visitas atendidas, la siguiente gratis. Null la apaga. */
  @IsOptional()
  @IsInt()
  @Min(LOYALTY_VISITS_MIN)
  @Max(LOYALTY_VISITS_MAX)
  loyaltyVisits?: number | null;

  /** Sustituye la lista completa de recursos que lo ofrecen. */
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  resourceIds?: string[];
}
