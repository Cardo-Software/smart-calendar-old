import type { ConfirmDeletionDto } from '../../dto/account-deletion.dto';

export type ConfirmBusinessDeletionCommand = ConfirmDeletionDto;

/** El enlace del correo: borra el negocio con todo lo suyo. */
export abstract class ConfirmBusinessDeletionApi {
  abstract execute(command: ConfirmBusinessDeletionCommand): Promise<void>;
}
