import { Transform } from 'class-transformer';
import { IsEmail, Matches, MaxLength } from 'class-validator';

import { normalizeEmail, trim } from '../../common/validation';

/** Seis dígitos, tal como llegan en el correo. */
export const OTP_CODE_PATTERN = /^\d{6}$/;
export const OTP_CODE_MESSAGE = 'El código son 6 dígitos.';

/** "Mándame un código". No dice si el correo tiene cuenta. */
export class RequestOtpDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(255)
  email!: string;
}

/** El código que llegó al correo: valida el correo y abre sesión. */
export class VerifyOtpDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @Transform(trim)
  @Matches(OTP_CODE_PATTERN, { message: OTP_CODE_MESSAGE })
  code!: string;
}
