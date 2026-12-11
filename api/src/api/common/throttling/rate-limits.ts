import { Throttle, type ThrottlerOptions } from '@nestjs/throttler';

const MINUTE_MS = 60_000;

/**
 * Límites por IP y minuto. El global cubre el uso normal de la interfaz con
 * holgura; los de autenticación frenan la fuerza bruta de contraseñas y el
 * alta masiva de cuentas; el de disponibilidad protege la consulta más cara
 * que se puede lanzar sin sesión.
 */
export const GLOBAL_RATE_LIMIT: ThrottlerOptions = {
  name: 'default',
  ttl: MINUTE_MS,
  limit: 120,
};

/** Login, registro y alta de negocio: 10 intentos por minuto. */
export const AuthRateLimit = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { ttl: MINUTE_MS, limit: 10 } });

/** Refresco de sesión: más que el login, porque lo dispara la app sola. */
export const RefreshRateLimit = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { ttl: MINUTE_MS, limit: 30 } });

/** Disponibilidad pública (recorre hasta 14 días por llamada). */
export const AvailabilityRateLimit = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { ttl: MINUTE_MS, limit: 40 } });

/** Asistente del plano: cada turno llama a Claude y cuesta dinero. */
export const AssistantRateLimit = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { ttl: MINUTE_MS, limit: 10 } });
