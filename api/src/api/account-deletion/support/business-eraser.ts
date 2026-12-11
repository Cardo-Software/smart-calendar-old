import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import {
  AccountEntity,
  BookingEntity,
  BusinessEntity,
  ClientAssistantMessageEntity,
  ClientEntity,
  FloorElementEntity,
  ResourceEntity,
  ServiceEntity,
  TableZoneEntity,
} from '../../../domain/smart_calendar/entities';
import { PhotoStorageService } from '../../../providers/photo-storage';

/**
 * Borra un negocio con todo lo suyo, en una transacción. El orden lo marcan
 * las claves foráneas (RESTRICT hacia el negocio):
 *
 *   citas → preguntas al asistente → clientes → recursos (arrastran horario, portafolio y servicios
 *   que ofrecen) → elementos del plano → zonas de las mesas → servicios →
 *   cuentas → negocio
 *   (arrastra sesiones).
 *
 * Las fotos del bucket se borran después, fuera de la transacción: si
 * fallara, quedarían archivos sin dueño, pero el negocio ya no existe.
 */
@Injectable()
export class BusinessEraser {
  private readonly logger = new Logger(BusinessEraser.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly photos: PhotoStorageService,
  ) {}

  async erase(businessId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const scope = { business_id: businessId };

      await manager.delete(BookingEntity, scope);
      await manager.delete(ClientAssistantMessageEntity, scope);
      await manager.delete(ClientEntity, scope);
      await manager.delete(ResourceEntity, scope);
      await manager.delete(FloorElementEntity, scope);
      await manager.delete(TableZoneEntity, scope);
      await manager.delete(ServiceEntity, scope);
      await manager.delete(AccountEntity, scope);
      await manager.delete(BusinessEntity, { id: businessId });
    });

    await this.photos.removeBusiness(businessId);

    this.logger.log(`Negocio ${businessId} eliminado por su dueño.`);
  }
}
