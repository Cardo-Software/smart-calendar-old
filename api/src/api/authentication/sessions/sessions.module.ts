import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthSessionEntity } from '../../../domain/smart_calendar/entities';
import { SessionService } from './session.service';

/**
 * Sesiones revocables. Lo importan autenticación (login, refresco, cierre) y
 * el perfil del cliente (cambiar la contraseña cierra las demás sesiones).
 */
@Module({
  imports: [TypeOrmModule.forFeature([AuthSessionEntity])],
  providers: [SessionService],
  exports: [SessionService],
})
export class SessionsModule {}
