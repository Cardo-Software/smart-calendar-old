/**
 * Doble de `@nestjs/typeorm` para los tests unitarios.
 *
 * El paquete real es ESM puro y jest (CommonJS + ts-jest) no puede cargarlo.
 * Los specs construyen los servicios a mano con stubs, así que los
 * decoradores de inyección sólo tienen que existir: aquí no hacen nada.
 * Se mapea en `jest.moduleNameMapper` (package.json); el build no lo ve.
 */
type Decorator = (...args: unknown[]) => void;

const noopDecorator = (): Decorator => () => undefined;

export const InjectRepository = noopDecorator;
export const InjectDataSource = noopDecorator;
export const InjectEntityManager = noopDecorator;

export function getRepositoryToken(entity: { name: string }): string {
  return `${entity.name}Repository`;
}

export const TypeOrmModule = {
  forRoot: () => ({ module: class TypeOrmModule {} }),
  forRootAsync: () => ({ module: class TypeOrmModule {} }),
  forFeature: () => ({ module: class TypeOrmModule {} }),
};
