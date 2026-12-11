import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class PortfolioItemDto {
  @IsString()
  @MinLength(1)
  beforePhoto!: string;

  @IsString()
  @MinLength(1)
  afterPhoto!: string;
}

/** Sustituye el portafolio completo; el orden del array define el orden. */
export class ReplacePortfolioDto {
  @IsArray()
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => PortfolioItemDto)
  items!: PortfolioItemDto[];
}
