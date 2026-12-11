import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { emptyToNull, trim } from '../../common/validation';

export class UpdateResourceDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;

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

  /**
   * Foto: un data URL la sube al bucket, la URL actual la deja como está y
   * null la quita.
   */
  @IsOptional()
  @IsString()
  photo?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number | null;
}
