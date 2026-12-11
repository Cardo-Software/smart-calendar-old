import type { RequestOtpDto } from '../../dto';

export type RequestAccountOtpCommand = RequestOtpDto;

/** "Mándame un código" del dueño. No dice si la cuenta existe. */
export abstract class RequestAccountOtpApi {
  abstract execute(command: RequestAccountOtpCommand): Promise<void>;
}
