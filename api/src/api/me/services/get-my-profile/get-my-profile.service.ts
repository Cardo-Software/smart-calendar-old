import { Injectable } from '@nestjs/common';

import { GetClientByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/client';
import type { RequestActor } from '../../../authentication';
import { AuthenticationException, ErrorCode } from '../../../common/exceptions';
import { toMyProfileView, type MyProfileView } from '../../dto';
import { GetMyProfileApi } from './get-my-profile.api';

@Injectable()
export class GetMyProfileService extends GetMyProfileApi {
  constructor(private readonly clients: GetClientByIdAdapterApi) {
    super();
  }

  async execute(actor: RequestActor): Promise<MyProfileView> {
    const client = await this.clients.execute({
      businessId: actor.businessId,
      id: actor.id,
    });

    if (!client) {
      // La ficha desapareció con la sesión abierta: no hay perfil que servir.
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    return toMyProfileView(client);
  }
}
