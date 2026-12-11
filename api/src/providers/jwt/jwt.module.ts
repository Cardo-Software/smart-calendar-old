import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { TokenService } from './token.service';

/**
 * JwtModule se registra sin secreto: TokenService lo pasa en cada firma y
 * verificación porque acceso y refresco usan secretos distintos. Se exporta
 * también JwtModule para que otros firmantes (enlaces de correo) reutilicen
 * el JwtService.
 */
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [TokenService],
  exports: [TokenService, JwtModule],
})
export class AppJwtModule {}
