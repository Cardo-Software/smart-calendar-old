import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { ResourcePortfolioItemEntity } from '../../../../domain/smart_calendar/entities';
import { PhotoStorageService } from '../../../../providers/photo-storage';
import type { RequestActor } from '../../../authentication';
import { toPortfolioItemView, type PortfolioItemView } from '../../dto';
import { findOwnedResource } from '../../support/resource-lookup';
import {
  ReplacePortfolioApi,
  ReplacePortfolioCommand,
} from './replace-portfolio.api';

@Injectable()
export class ReplacePortfolioService extends ReplacePortfolioApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly photos: PhotoStorageService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    resourceId: string,
    command: ReplacePortfolioCommand,
  ): Promise<PortfolioItemView[]> {
    const resource = await findOwnedResource(
      this.dataSource.manager,
      actor.businessId,
      resourceId,
    );

    // Las fotos que ya tenía se reenvían como URL y se conservan; las nuevas
    // llegan como data URL y se suben antes de abrir la transacción.
    const current = await this.dataSource.manager.find(
      ResourcePortfolioItemEntity,
      { where: { resource_id: resource.id } },
    );
    const kept = new Set(
      current.flatMap((item) => [item.before_photo, item.after_photo]),
    );
    const items: { before_photo: string; after_photo: string }[] = [];

    for (const item of command.items) {
      items.push({
        before_photo: await this.accept(item.beforePhoto, kept, actor),
        after_photo: await this.accept(item.afterPhoto, kept, actor),
      });
    }

    const rows = await this.dataSource.transaction(async (manager) => {
      await manager.delete(ResourcePortfolioItemEntity, {
        resource_id: resource.id,
      });

      if (items.length > 0) {
        await manager.insert(
          ResourcePortfolioItemEntity,
          items.map((item, index) => ({
            resource_id: resource.id,
            ...item,
            sort_order: index,
          })),
        );
      }

      return manager.find(ResourcePortfolioItemEntity, {
        where: { resource_id: resource.id },
        order: { sort_order: 'ASC' },
      });
    });

    const inUse = new Set(
      items.flatMap((item) => [item.before_photo, item.after_photo]),
    );
    await this.photos.remove([...kept].filter((photo) => !inUse.has(photo)));

    return rows.map(toPortfolioItemView);
  }

  private async accept(
    photo: string,
    kept: ReadonlySet<string>,
    actor: RequestActor,
  ): Promise<string> {
    // `accept` sólo devuelve null si recibe null, y el DTO exige texto.
    return (await this.photos.accept(
      photo,
      kept,
      actor.businessId,
      'portfolio',
    )) as string;
  }
}
