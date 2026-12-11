import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import {
  RESOURCE_KINDS,
  type ResourceKind,
} from '../../../domain/smart_calendar/entities';
import { emptyToNull, trim } from '../../common/validation';

export class CreateResourceDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name!: string;

  /** Si falta, el caso de uso lo deriva del giro del negocio. */
  @IsOptional()
  @IsIn(RESOURCE_KINDS)
  kind?: ResourceKind;

  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  description?: string | null;

  /** Zona de la mesa (sólo mesas); null la deja sin zona. */
  @IsOptional()
  @IsUUID()
  zoneId?: string | null;

  /** Comensales máximos; obligatorio para mesas (lo exige el caso de uso). */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number | null;
}
