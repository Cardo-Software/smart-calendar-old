import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

import { emptyToNull, trim } from '../../common/validation';

/**
 * Nuevo nombre del plano. En el principal, vacío o null vuelve al nombre
 * por defecto; en una zona es obligatorio.
 */
export class RenameFloorPlanDto {
  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name!: string | null;
}
