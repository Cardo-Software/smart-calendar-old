import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

import {
  PASSWORD_MAX,
  PASSWORD_MESSAGE,
  PASSWORD_MIN,
  PASSWORD_PATTERN,
  PHONE_MESSAGE,
  PHONE_PATTERN,
  normalizeEmail,
  trim,
} from '../../common/validation';

export class UpdateMyProfileDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;

  @Transform(trim)
  @IsOptional()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string;

  /** Con él se entra: puede cambiarse, pero no quitarse. */
  @Transform(normalizeEmail)
  @ValidateIf((dto: UpdateMyProfileDto) => dto.email !== undefined)
  @IsEmail()
  @MaxLength(255)
  email?: string;

  /** Poner o cambiar la contraseña; si ya tiene una, exige la actual. */
  @IsOptional()
  @IsString()
  @MaxLength(PASSWORD_MAX)
  currentPassword?: string;

  @IsOptional()
  @IsString()
  @MinLength(PASSWORD_MIN)
  @MaxLength(PASSWORD_MAX)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  newPassword?: string;
}
