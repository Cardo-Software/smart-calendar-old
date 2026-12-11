import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, MoreThan } from 'typeorm';

import {
  ACTIVE_BOOKING_STATUSES,
  BookingEntity,
  BookingStatus,
  CancelledBy,
  ClientAssistantMessageEntity,
  ClientEntity,
} from '../../../domain/smart_calendar/entities';
import { ClockService } from '../../../providers/clock';
import { ActorKind } from '../../../providers/jwt';
import { SessionService } from '../../authentication/sessions';

/** Nombre que queda en las citas pasadas de quien borró su cuenta. */
export const DELETED_CLIENT_NAME = 'Cliente eliminado';

export interface ClientToErase {
  id: string;
  businessId: string;
  /** Zona del negocio: "próximas" son las que empiezan después de su ahora. */
  timezone: string;
}

/**
 * Borra los datos de un cliente que eliminó su cuenta. La fila se queda
 * —sus citas pasadas la referencian y son la historia del negocio— pero sin
 * nada que lo identifique: ni nombre, ni teléfono, ni correo, ni contraseña.
 * Sus citas próximas se cancelan, lo que le escribió al asistente se borra y
 * sus sesiones se cierran.
 */
@Injectable()
export class ClientEraser {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly sessions: SessionService,
    private readonly clock: ClockService,
  ) {}

  async erase(client: ClientToErase): Promise<void> {
    const now = this.clock.now();
    const wallNow = this.clock.wallClockIn(client.timezone);

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        BookingEntity,
        {
          business_id: client.businessId,
          client_id: client.id,
          status: In([...ACTIVE_BOOKING_STATUSES]),
          starts_at: MoreThan(wallNow),
        },
        {
          status: BookingStatus.CANCELLED,
          cancelled_at: now,
          cancelled_by: CancelledBy.CLIENT,
        },
      );

      await manager.delete(ClientAssistantMessageEntity, {
        business_id: client.businessId,
        client_id: client.id,
      });

      await manager.update(
        ClientEntity,
        { id: client.id, business_id: client.businessId },
        {
          name: DELETED_CLIENT_NAME,
          // El teléfono es obligatorio y único por negocio: un marcador
          // único libera el número real para quien quiera registrarlo.
          phone: `del-${randomUUID().replace(/-/g, '').slice(0, 28)}`,
          email: null,
          password_hash: null,
          registered_at: null,
          email_verified_at: null,
          email_verification_sent_at: null,
          deleted_at: now,
        },
      );
    });

    await this.sessions.revokeAll({ kind: ActorKind.CLIENT, id: client.id });
  }
}
