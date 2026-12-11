import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { openConnection } from './connection';

/**
 * Aplica en orden las migraciones `database/NN_*.sql` que aún no constan en
 * `schema_migrations`. Forward-only: nunca revierte ni reaplica.
 */
const MIGRATION_PATTERN = /^(\d{2,})_(.+)\.sql$/;
const MIGRATIONS_DIR = join(__dirname, '..');

interface MigrationFile {
  version: number;
  name: string;
  path: string;
}

async function listMigrations(): Promise<MigrationFile[]> {
  const entries = await readdir(MIGRATIONS_DIR);
  const files: MigrationFile[] = [];

  for (const entry of entries) {
    const match = MIGRATION_PATTERN.exec(entry);

    if (match) {
      files.push({
        version: Number(match[1]),
        name: entry,
        path: join(MIGRATIONS_DIR, entry),
      });
    }
  }

  const versions = new Set<number>();

  for (const file of files) {
    if (versions.has(file.version)) {
      throw new Error(`Número de migración repetido: ${file.version}.`);
    }
    versions.add(file.version);
  }

  return files.sort((a, b) => a.version - b.version);
}

async function main(): Promise<void> {
  const { connection, target } = await openConnection({ ensureDatabase: true });

  try {
    await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version INT UNSIGNED NOT NULL, name VARCHAR(120) NOT NULL,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (version))`);

    const [rows] = await connection.query<
      { version: number }[] & import('mysql2').RowDataPacket[]
    >('SELECT version FROM schema_migrations ORDER BY version');
    const applied = new Set(rows.map((row) => Number(row.version)));
    const pending = (await listMigrations()).filter(
      (m) => !applied.has(m.version),
    );

    if (pending.length === 0) {
      console.log(`[${target.database}] Sin migraciones pendientes.`);
      return;
    }

    for (const migration of pending) {
      const sql = await readFile(migration.path, 'utf8');
      console.log(`[${target.database}] Aplicando ${migration.name}...`);
      await connection.query(sql);
      await connection.query(
        'INSERT INTO schema_migrations (version, name) VALUES (?, ?)',
        [migration.version, migration.name],
      );
    }

    console.log(
      `[${target.database}] ${pending.length} migración(es) aplicada(s).`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
