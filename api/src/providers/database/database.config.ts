import type { MysqlConnectionOptions } from 'typeorm/driver/mysql/MysqlConnectionOptions';

export interface DatabaseTarget {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/**
 * Traduce DATABASE_URL (mysql://usuario:clave@host:puerto/base) a las
 * opciones del driver. Se construye el objeto porque hacen falta opciones que
 * la URL no expresa (zona horaria, clave pública RSA).
 */
export function parseDatabaseUrl(raw: string): DatabaseTarget {
  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw new Error(
      'DATABASE_URL no es una URL válida. Formato esperado: ' +
        'mysql://usuario:clave@host:puerto/base',
    );
  }

  const database = url.pathname.replace(/^\//, '');

  if (!url.hostname || !database) {
    throw new Error(
      'DATABASE_URL incompleta: faltan host o nombre de base de datos.',
    );
  }

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
  };
}

export interface DatabaseOptionsInput {
  url: string;
  isProduction: boolean;
  entities: MysqlConnectionOptions['entities'];
}

export function buildDatabaseOptions(
  input: DatabaseOptionsInput,
): MysqlConnectionOptions {
  const target = parseDatabaseUrl(input.url);

  return {
    type: 'mysql',
    host: target.host,
    port: target.port,
    username: target.user,
    password: target.password,
    database: target.database,
    entities: input.entities,
    // El esquema vive en database/NN_*.sql: TypeORM nunca lo toca.
    synchronize: false,
    migrationsRun: false,
    // Los DATETIME guardan la hora local del negocio codificada como UTC;
    // 'Z' impide que el driver aplique el huso del servidor al leer/escribir.
    timezone: 'Z',
    charset: 'utf8mb4',
    logging: input.isProduction ? ['error'] : ['error', 'warn'],
    // mysql2 negocia caching_sha2_password (pide la clave pública RSA al
    // servidor) sin opciones extra; sólo se acota el pool.
    extra: { connectionLimit: 10 },
  };
}
