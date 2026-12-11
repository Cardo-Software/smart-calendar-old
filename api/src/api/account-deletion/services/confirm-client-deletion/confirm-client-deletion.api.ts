import type { ConfirmDeletionDto } from '../../dto/account-deletion.dto';

export interface ConfirmClientDeletionCommand extends ConfirmDeletionDto {
  /** El negocio de la URL: el enlace sólo vale en la página de su negocio. */
  slug: string;
}

/** El enlace del correo: borra de verdad la cuenta del cliente. */
export abstract class ConfirmClientDeletionApi {
  abstract execute(command: ConfirmClientDeletionCommand): Promise<void>;
}
