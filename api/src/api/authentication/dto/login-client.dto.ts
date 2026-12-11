import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength } from 'class-validator';

import { normalizeEmail } from '../../common/validation';

/** Entrar con contraseña: sólo con el correo, único dentro del negocio. */
export class LoginClientDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @MaxLength(72)
  password!: string;
}
