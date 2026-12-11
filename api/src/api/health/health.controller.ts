import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BusinessEntity } from '../../domain/smart_calendar/entities';
import { Public } from '../authentication';
import { SkipThrottle } from '@nestjs/throttler';

export interface HealthView {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
}

/** Sonda de vida. Ejecuta una consulta real: el pool es perezoso y una
 *  conexión "abierta" no prueba credenciales. */
@Controller('health')
export class HealthController {
  constructor(
    @InjectRepository(BusinessEntity)
    private readonly businesses: Repository<BusinessEntity>,
  ) {}

  @Public()
  @SkipThrottle()
  @Get()
  async check(): Promise<HealthView> {
    try {
      await this.businesses.exists();
      return { status: 'ok', database: 'up' };
    } catch {
      return { status: 'degraded', database: 'down' };
    }
  }
}
