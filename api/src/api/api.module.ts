import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';

import { BusinessChangesModule } from '../providers/business-changes';
import { ClockModule } from '../providers/clock';
import { DatabaseModule } from '../providers/database';
import { AppJwtModule } from '../providers/jwt';
import { AppLoggerModule } from '../providers/logger';
import { ClaudeModule } from '../providers/claude';
import { MailModule } from '../providers/mail';
import { PasswordModule } from '../providers/password';
import { PhotoStorageModule } from '../providers/photo-storage';
import { AccountDeletionModule } from './account-deletion';
import { AccountEmailModule } from './account-email';
import { AccountPasswordModule } from './account-password';
import { AnalyticsModule } from './analytics';
import { AuthenticationModule } from './authentication/authentication.module';
import { JwtGuard, RolesGuard } from './authentication';
import { GLOBAL_RATE_LIMIT } from './common/throttling';
import { AvailabilityModule } from './availability';
import { BookingAssistantModule } from './booking-assistant';
import { BookingsModule } from './bookings';
import { BusinessModule } from './business';
import { ClientsModule } from './clients';
import {
  NotifyClientsInterceptor,
  ResponseInterceptor,
  ServerExceptionFilter,
  UnknownExceptionFilter,
  validationExceptionFactory,
} from './common';
import { DashboardModule } from './dashboard';
import { FloorPlansModule } from './floor-plans';
import { HealthModule } from './health';
import { LoyaltyModule } from './loyalty';
import { MeModule } from './me';
import { PublicBusinessModule } from './public-business';
import { ResourcesModule } from './resources';
import { ServicesModule } from './services';
import { TableZonesModule } from './table-zones';

/** El cron sólo tiene sentido en un proceso de larga vida. */
function isSchedulerEnabled(): boolean {
  return (process.env['SCHEDULER_ENABLED'] ?? 'true') !== 'false';
}

/**
 * Raíz del grafo de módulos y ÚNICO lugar donde se registran los globales
 * (pipe, interceptor, filtros, guards). Van como APP_* y no en main.ts para
 * que la app real y los tests e2e compartan exactamente el mismo
 * comportamiento.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true }),
    AppLoggerModule,
    ThrottlerModule.forRoot([GLOBAL_RATE_LIMIT]),
    DatabaseModule,
    ...(isSchedulerEnabled() ? [ScheduleModule.forRoot()] : []),

    // Infraestructura global (providers/).
    ClockModule,
    BusinessChangesModule,
    PasswordModule,
    AppJwtModule,
    MailModule,
    ClaudeModule,
    PhotoStorageModule,

    // Features (api/).
    HealthModule,
    AuthenticationModule,
    BusinessModule,
    ResourcesModule,
    ServicesModule,
    TableZonesModule,
    FloorPlansModule,
    ClientsModule,
    AvailabilityModule,
    PublicBusinessModule,
    BookingsModule,
    MeModule,
    LoyaltyModule,
    BookingAssistantModule,
    DashboardModule,
    AnalyticsModule,
    AccountDeletionModule,
    AccountEmailModule,
    AccountPasswordModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useFactory: () =>
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
          // Sin enableImplicitConversion: los DTO de query declaran su
          // conversión con @Type(). Produce ValidationException en vez de
          // BadRequestException.
          exceptionFactory: validationExceptionFactory,
        }),
    },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_INTERCEPTOR, useClass: NotifyClientsInterceptor },
    // Nest evalúa el ÚLTIMO filtro registrado primero: el catch-all va
    // antes para que ServerExceptionFilter gane.
    { provide: APP_FILTER, useClass: UnknownExceptionFilter },
    { provide: APP_FILTER, useClass: ServerExceptionFilter },
    // Límite de peticiones antes de nada: una ráfaga se rechaza sin
    // verificar tokens ni tocar la base. Después autenticación y autorización.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class ApiModule {
  constructor(config: ConfigService) {
    // Fallar pronto: sin secretos no hay sesiones válidas.
    config.getOrThrow<string>('JWT_SECRET');
    config.getOrThrow<string>('JWT_REFRESH_SECRET');
  }
}
