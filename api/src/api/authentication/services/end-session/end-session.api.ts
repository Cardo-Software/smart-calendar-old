import type { RefreshSessionDto } from '../../dto';

export type EndSessionCommand = RefreshSessionDto;

/** Cerrar sesión: revoca la sesión del token de refresco. */
export abstract class EndSessionApi {
  abstract execute(command: EndSessionCommand): Promise<void>;
}
