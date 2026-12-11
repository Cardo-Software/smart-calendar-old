import { Transform, Type } from 'class-transformer';
import { IsOptional, IsString, Length, ValidateNested } from 'class-validator';

import { ReplaceOpeningHoursDto } from '../../business/dto';
import { trim } from '../../common/validation';

/**
 * Horario propio de la zona: como el del restaurante, una apertura y un
 * cierre los días que abre. Null (o sin mandarlo al crear) = sigue el del
 * restaurante.
 */
export class ZoneHoursDto extends ReplaceOpeningHoursDto {}

export class CreateTableZoneDto {
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  name!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ZoneHoursDto)
  hours?: ZoneHoursDto | null;
}

export class UpdateTableZoneDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(1, 60)
  name?: string;

  /** Null quita el horario propio: la zona vuelve a seguir al restaurante. */
  @IsOptional()
  @ValidateNested()
  @Type(() => ZoneHoursDto)
  hours?: ZoneHoursDto | null;
}
