import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { ApiModule } from '../api/api.module';
import { SendRemindersService } from '../api/bookings/services/send-reminders';

/**
 * Ejecuta UNA vuelta del cron de recordatorios y termina. Útil para probar
 * el envío sin esperar diez minutos, y como job externo si algún día el
 * proceso web corre sin scheduler (SCHEDULER_ENABLED=false).
 *
 *   npm run job:reminders  (node dist/jobs/run-reminders.js)
 */
async function main(): Promise<void> {
  process.env['SCHEDULER_ENABLED'] = 'false';
  const app = await NestFactory.createApplicationContext(ApiModule, {
    logger: ['warn', 'error'],
  });

  try {
    const sent = await app.get(SendRemindersService).run();
    console.log(`Recordatorios enviados: ${sent}.`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
