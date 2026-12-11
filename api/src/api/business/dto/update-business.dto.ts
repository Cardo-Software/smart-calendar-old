import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import {
  PHONE_MESSAGE,
  PHONE_PATTERN,
  emptyToNull,
  normalizeEmail,
  trim,
} from '../../common/validation';

/** Todo opcional: PATCH parcial. Los nulos borran el campo. */
export class UpdateBusinessDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string | null;

  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string | null;

  @Transform(emptyToNull)
  @Transform(normalizeEmail)
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  contactEmail?: string | null;

  /**
   * Portada: un data URL la sube al bucket, la URL actual la deja como está
   * y null la quita.
   */
  @IsOptional()
  @IsString()
  photo?: string | null;

  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  headline?: string | null;

  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @Transform(emptyToNull)
  @Transform(trim)
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  googleReviewUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  remindersEnabled?: boolean;

  /** Entre 1 hora y una semana. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  reminderHoursBefore?: number;
}
