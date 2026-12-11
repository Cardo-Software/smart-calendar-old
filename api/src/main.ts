import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Logger } from 'nestjs-pino';

import { ApiModule } from './api/api.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    ApiModule,
    // trustProxy: detrás de un proxy (nginx, un PaaS) la IP real llega en
    // X-Forwarded-For; sin esto el límite de peticiones contaría al proxy
    // como único cliente. Se activa por .env para no confiar en la cabecera
    // cuando la API está expuesta directamente.
    new FastifyAdapter({ trustProxy: process.env['TRUST_PROXY'] === 'true' }),
    { bufferLogs: true },
  );

  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api');

  // CORS: el navegador bloquea las peticiones del frontend por ser de otro
  // origen. El default de @fastify/cors es sólo GET,HEAD,POST: sin la lista
  // de métodos, cualquier PATCH/PUT/DELETE fallaría en el preflight.
  const config = app.get(ConfigService);
  const allowedOrigins = config
    .get<string>('CORS_ALLOWED_ORIGINS', 'http://localhost:4200')
    .split(',')
    .map((origin) => origin.trim());

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: false,
  });

  // Cierra el pool de MySQL al apagar el proceso.
  app.enableShutdownHooks();

  const port = config.get<number>('PORT', 3000);

  // 0.0.0.0 para que el host exponga el puerto, no sólo loopback.
  await app.listen({ port, host: '0.0.0.0' });
}

void bootstrap();
