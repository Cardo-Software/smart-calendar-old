import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import {
  TABLE_SHAPES,
  type TableShape,
} from '../../../domain/smart_calendar/entities';
import { trim } from '../../common/validation';
import {
  MAX_PLAN_ITEMS,
  MAX_PLAN_SIZE,
  MAX_TABLE_SIDE,
  MIN_PLAN_SIZE,
  PLAN_ROTATIONS,
} from '../support/floor-plan-limits';
import { FloorElementDto, ReplaceFloorPlanDto } from './replace-floor-plan.dto';

/** Turnos de la conversación que se aceptan: lo demás ya no aporta y cuesta. */
export const MAX_ASSISTANT_MESSAGES = 30;
/** Lo más largo que puede escribir el dueño en un mensaje. */
export const MAX_ASSISTANT_TEXT = 2000;

/** Una mesa de una propuesta anterior: existente (`tableId`) o por crear. */
export class AssistantTableDto {
  @IsOptional()
  @IsUUID()
  tableId?: string | null;

  @Transform(trim)
  @IsString()
  @Length(1, 120)
  name!: string;

  @IsInt()
  @Min(0)
  @Max(500)
  capacity!: number;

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

/** Lo que el asistente propuso antes, tal como lo devolvió la API. */
export class AssistantProposalDto {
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
  @Type(() => AssistantTableDto)
  tables!: AssistantTableDto[];

  @IsArray()
  @ArrayMaxSize(MAX_PLAN_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => FloorElementDto)
  elements!: FloorElementDto[];
}

export class AssistantMessageDto {
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @IsString()
  @MaxLength(MAX_ASSISTANT_TEXT)
  text!: string;

  /** Sólo en los del asistente que traían un plano. */
  @IsOptional()
  @ValidateNested()
  @Type(() => AssistantProposalDto)
  proposal?: AssistantProposalDto | null;
}

/**
 * Un turno del asistente: la conversación hasta ahora (el último mensaje es
 * del dueño) y lo que hay en el editor en este momento, guardado o no.
 */
export class DesignFloorPlanDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ASSISTANT_MESSAGES)
  @ValidateNested({ each: true })
  @Type(() => AssistantMessageDto)
  messages!: AssistantMessageDto[];

  @ValidateNested()
  @Type(() => ReplaceFloorPlanDto)
  current!: ReplaceFloorPlanDto;
}
