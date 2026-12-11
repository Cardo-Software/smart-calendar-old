import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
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

/** Alta de cliente dentro de un negocio (`/public/:slug/auth/register`). */
export class RegisterClientDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name!: string;

  /** Canal de contacto del negocio. Único dentro del negocio. */
  @Transform(trim)
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone!: string;

  /** Con él se entra (llega el código) y le llegan los avisos de sus citas. */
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
