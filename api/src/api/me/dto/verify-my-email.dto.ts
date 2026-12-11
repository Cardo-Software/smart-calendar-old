import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

import {
  OTP_CODE_MESSAGE,
  OTP_CODE_PATTERN,
} from '../../authentication/dto/otp.dto';
import { trim } from '../../common/validation';

/** El código que llegó al correo nuevo del perfil. */
export class VerifyMyEmailDto {
  @Transform(trim)
  @Matches(OTP_CODE_PATTERN, { message: OTP_CODE_MESSAGE })
  code!: string;
}
