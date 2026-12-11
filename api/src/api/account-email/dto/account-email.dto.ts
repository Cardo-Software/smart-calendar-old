import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { normalizeEmail } from '../../common/validation';

/**
 * Pedir el cambio exige la contraseña si se tiene una: con una sesión robada
 * no se puede llevar la cuenta a otro correo. Sin contraseña, lo confirma el
 * enlace que llega al correo nuevo.
 */
export class RequestEmailChangeDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}

/** El token del enlace que llega al correo nuevo. */
export class ConfirmEmailChangeDto {
  @IsString()
  @MinLength(20)
  token!: string;
}

/** El enlace salió hacia el correo nuevo; la cuenta sigue con el anterior. */
export interface EmailChangeRequestResult {
  status: 'EMAIL_SENT';
  email: string;
}

/** La cuenta y el correo con el que inicia sesión desde ahora. */
export interface EmailChangeResult {
  accountId: string;
  email: string;
}
