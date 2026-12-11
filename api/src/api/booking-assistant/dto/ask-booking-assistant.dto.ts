import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

import { trim } from '../../common/validation';
import { MAX_QUESTION_LENGTH } from '../support/booking-assistant-limits';

/**
 * `POST /me/assistant`: sólo la pregunta nueva. La conversación anterior la
 * pone la API desde lo guardado, nunca el navegador.
 */
export class AskBookingAssistantDto {
  @Transform(trim)
  @IsString()
  @Length(1, MAX_QUESTION_LENGTH)
  text!: string;
}
