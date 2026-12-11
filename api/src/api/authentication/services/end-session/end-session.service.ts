import { Injectable } from '@nestjs/common';

import { SessionService } from '../../sessions';
import { EndSessionApi, EndSessionCommand } from './end-session.api';

/**
 * Va con el token de refresco y no con el de acceso: así se puede cerrar
 * aunque el de acceso ya haya caducado, y es el de refresco el que importa
 * dejar inservible.
 */
@Injectable()
export class EndSessionService extends EndSessionApi {
  constructor(private readonly sessions: SessionService) {
    super();
  }

  async execute({ refreshToken }: EndSessionCommand): Promise<void> {
    await this.sessions.end(refreshToken);
  }
}
