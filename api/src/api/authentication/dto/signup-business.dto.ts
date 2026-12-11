import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

import {
  BUSINESS_TYPES,
  type BusinessType,
} from '../../../domain/smart_calendar/entities';
import {
  PASSWORD_MAX,
  PASSWORD_MESSAGE,
  PASSWORD_MIN,
  PASSWORD_PATTERN,
  PHONE_MESSAGE,
  PHONE_PATTERN,
  SLUG_MESSAGE,
  SLUG_PATTERN,
  emptyToNull,
  normalizeEmail,
  trim,
} from '../../common/validation';

/** Onboarding: negocio + cuenta del dueño en una sola petición. */
export class SignupBusinessDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  businessName!: string;

  @IsIn(BUSINESS_TYPES)
  businessType!: BusinessType;

  /** Si no viene, se deriva del nombre. */
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN, { message: SLUG_MESSAGE })
  slug?: string;

  /** Zona IANA (America/Mexico_City). La valida el caso de uso. */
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

  @Transform(trim)
  @IsString()
  @Length(2, 120)
  ownerName!: string;

  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  /** Opcional: se entra con el código del correo y se puede poner después. */
  @IsOptional()
  @IsString()
  @MinLength(PASSWORD_MIN)
  @MaxLength(PASSWORD_MAX)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password?: string;
}
