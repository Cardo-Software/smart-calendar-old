import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SMART_CALENDAR_ENTITIES } from '../../domain/smart_calendar/entities';
import { buildDatabaseOptions } from './database.config';

/**
 * Único punto de conexión a MySQL. Recibe la lista explícita de entidades
 * del barrel del dominio.
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        return buildDatabaseOptions({
          url: config.getOrThrow<string>('DATABASE_URL'),
          isProduction: config.get<string>('NODE_ENV') === 'production',
          entities: SMART_CALENDAR_ENTITIES,
        });
      },
    }),
  ],
})
export class DatabaseModule {}
