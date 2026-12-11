import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';

/**
 * Logger estructurado con pino-http: cada línea lleva el `requestId` de
 * Fastify, el mismo que devuelve `meta.requestId` en el envelope, para
 * correlar respuesta y log.
 */
@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProduction = config.get<string>('NODE_ENV') === 'production';

        return {
          pinoHttp: {
            level: config.get<string>(
              'LOG_LEVEL',
              isProduction ? 'info' : 'debug',
            ),
            // pino-http serializa las cabeceras de cada petición: sin esto el
            // Bearer de cada llamada quedaría escrito en el log.
            redact: {
              paths: ['req.headers.authorization', 'req.headers.cookie'],
              censor: '[redacted]',
            },
            // Las peticiones de salud y las OPTIONS del preflight sólo ensucian.
            autoLogging: {
              ignore: (req) =>
                req.url?.startsWith('/api/health') === true ||
                req.method === 'OPTIONS',
            },
            transport: isProduction
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: { singleLine: true, colorize: true },
                },
          },
        };
      },
    }),
  ],
})
export class AppLoggerModule {}
