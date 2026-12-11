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

/** "Cada 2" ya es muy generoso; más de 20 visitas nadie las junta. */
export const LOYALTY_VISITS_MIN = 2;
export const LOYALTY_VISITS_MAX = 20;

export class CreateServiceDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name!: string;

  /** De 5 minutos a 8 horas; es el paso de la disponibilidad. */
  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes!: number;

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

  /** Recursos que lo ofrecen; si falta, ninguno hasta que se asigne. */
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  resourceIds?: string[];
}
