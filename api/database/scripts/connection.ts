import { config as loadEnv } from 'dotenv';
import { createConnection, type Connection } from 'mysql2/promise';

/**
 * Conexión de los scripts de base de datos (migrar, sembrar). Lee
 * DATABASE_URL del .env igual que la API, pero fuera de Nest: estos scripts
 * corren antes de que exista una app.
 */
export interface DatabaseTarget {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export function parseDatabaseUrl(raw: string | undefined): DatabaseTarget {
  if (!raw) {
    throw new Error('Falta DATABASE_URL en el entorno (.env).');
  }

  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw new Error(
      'DATABASE_URL no es una URL válida. Formato: mysql://usuario:clave@host:puerto/base',
    );
  }

  const database = url.pathname.replace(/^\//, '');

  if (!url.hostname || !database) {
    throw new Error('DATABASE_URL incompleta: faltan host o base de datos.');
  }

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
  };
}

/**
 * Abre la conexión. Con `ensureDatabase` crea la base si no existe (conecta
 * primero sin ella): así `npm run db:migrate` funciona en una instalación
 * limpia.
 */
export async function openConnection(
  options: {
    ensureDatabase?: boolean;
  } = {},
): Promise<{ connection: Connection; target: DatabaseTarget }> {
  loadEnv();
  const target = parseDatabaseUrl(process.env['DATABASE_URL']);

  if (options.ensureDatabase) {
    const admin = await createConnection({ ...target, database: undefined });
    await admin.query(
      `CREATE DATABASE IF NOT EXISTS \`${target.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
    );
    await admin.end();
  }

  const connection = await createConnection({
    ...target,
    multipleStatements: true,
    timezone: 'Z',
  });

  return { connection, target };
}
