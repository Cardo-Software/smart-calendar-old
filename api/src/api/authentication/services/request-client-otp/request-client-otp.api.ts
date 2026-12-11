import type { RequestOtpDto } from '../../dto';

export interface RequestClientOtpCommand extends RequestOtpDto {
  slug: string;
}

/** "Mándame un código" del cliente. No dice si el cliente existe. */
export abstract class RequestClientOtpApi {
  abstract execute(command: RequestClientOtpCommand): Promise<void>;
}
