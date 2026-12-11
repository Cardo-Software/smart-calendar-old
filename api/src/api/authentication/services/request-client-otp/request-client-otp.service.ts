import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ClientEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { OtpSender } from '../../otp';
import {
  RequestClientOtpApi,
  RequestClientOtpCommand,
} from './request-client-otp.api';

@Injectable()
export class RequestClientOtpService extends RequestClientOtpApi {
  private readonly logger = new Logger(RequestClientOtpService.name);

  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly sender: OtpSender,
  ) {
    super();
  }

  async execute({ slug, email }: RequestClientOtpCommand): Promise<void> {
    const business = await this.businesses.execute({ slug });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
        { slug },
      );
    }

    const client = await this.clients.findOne({
      where: { business_id: business.id, email, deleted_at: IsNull() },
    });

    // Misma respuesta en todos los casos: quien pide no sabe si acertó.
    if (!client?.email) {
      return;
    }

    if (this.sender.isCoolingDown(client.email_verification_sent_at)) {
      this.logger.log('Código ignorado: se mandó otro hace menos de un minuto.');
      return;
    }

    await this.sender.send(
      {
        kind: ActorKind.CLIENT,
        id: client.id,
        businessId: business.id,
        email: client.email,
        name: client.name,
      },
      OtpPurpose.SIGN_IN,
    );
  }
}
