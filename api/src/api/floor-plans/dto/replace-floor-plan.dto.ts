import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import {
  FLOOR_ELEMENT_KINDS,
  TABLE_SHAPES,
  type FloorElementKind,
  type TableShape,
} from '../../../domain/smart_calendar/entities';
import { emptyToNull, trim } from '../../common/validation';
import {
  MAX_ELEMENT_SIDE,
  MAX_PLAN_ITEMS,
  MAX_PLAN_SIZE,
  MAX_TABLE_SIDE,
  MIN_PLAN_SIZE,
  PLAN_ROTATIONS,
} from '../support/floor-plan-limits';

/**
 * Lugar de una mesa en el lienzo, en celdas. `w` y `h` son lo que ocupa ya
 * girada; `rotation` sólo orienta el dibujo.
 */
export class TablePlacementDto {
  @IsUUID()
  id!: string;

  @IsInt()
  @Min(0)
  @Max(MAX_PLAN_SIZE - 1)
  x!: number;

  @IsInt()
  @Min(0)
  @Max(MAX_PLAN_SIZE - 1)
  y!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_TABLE_SIDE)
  w!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_TABLE_SIDE)
  h!: number;

  @IsIn(PLAN_ROTATIONS)
  rotation!: number;

  @IsIn(TABLE_SHAPES)
  shape!: TableShape;
}

/** Algo fijo del local: barra, puerta, ventana, un texto... */
export class FloorElementDto {
  @IsIn(FLOOR_ELEMENT_KINDS)
  kind!: FloorElementKind;

  /** Obligatorio en LABEL; en el resto, nombre opcional ("Barra de café"). */
  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  label?: string | null;

  /** Hasta el borde: una pared puede ir sobre la última raya del plano. */
  @IsInt()
  @Min(0)
  @Max(MAX_PLAN_SIZE)
  x!: number;

  @IsInt()
  @Min(0)
  @Max(MAX_PLAN_SIZE)
  y!: number;

  /** 0 sólo en paredes y ventanas, que son líneas (lo revisa el servicio). */
  @IsInt()
  @Min(0)
  @Max(MAX_ELEMENT_SIDE)
  w!: number;

  @IsInt()
  @Min(0)
  @Max(MAX_ELEMENT_SIDE)
  h!: number;

  @IsIn(PLAN_ROTATIONS)
  rotation!: number;
}

/**
 * El lienzo completo. Las mesas de ese lienzo que no vienen quedan sin
 * colocar; los elementos se reemplazan todos.
 */
export class ReplaceFloorPlanDto {
  @IsInt()
  @Min(MIN_PLAN_SIZE)
  @Max(MAX_PLAN_SIZE)
  cols!: number;

  @IsInt()
  @Min(MIN_PLAN_SIZE)
  @Max(MAX_PLAN_SIZE)
  rows!: number;

  @IsArray()
  @ArrayMaxSize(MAX_PLAN_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => TablePlacementDto)
  tables!: TablePlacementDto[];

  @IsArray()
  @ArrayMaxSize(MAX_PLAN_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => FloorElementDto)
  elements!: FloorElementDto[];
}
