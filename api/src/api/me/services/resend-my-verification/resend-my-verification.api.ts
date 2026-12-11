import type { RequestActor } from '../../../authentication';

/** "No me llegó el correo": reenvía el enlace al correo del perfil. */
export abstract class ResendMyVerificationApi {
  abstract execute(actor: RequestActor): Promise<void>;
}
