/**
 * Doble de `@nestjs/config` para los tests unitarios, igual que el de
 * `@nestjs/typeorm`: el paquete real es ESM puro y jest (CommonJS + ts-jest)
 * no puede cargarlo. Los specs pasan su propio doble de `ConfigService`, así
 * que aquí sólo hace falta que la clase exista como tipo y token de
 * inyección. Se mapea en `jest.moduleNameMapper` (package.json).
 */
export class ConfigService {
  get(_key: string, fallback?: unknown): unknown {
    return fallback;
  }

  getOrThrow(key: string): unknown {
    throw new Error(`ConfigService doble: nadie definió ${key}.`);
  }
}

export const ConfigModule = {
  forRoot: () => ({ module: class ConfigModule {} }),
  forFeature: () => ({ module: class ConfigModule {} }),
};
