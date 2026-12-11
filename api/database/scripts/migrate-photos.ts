import 'reflect-metadata';

import type { ConfigService } from '@nestjs/config';
import type { RowDataPacket } from 'mysql2';

import {
  PhotoStorageService,
  type PhotoFolder,
} from '../../src/providers/photo-storage';
import { openConnection } from './connection';

/**
 * Sube al bucket las fotos que aún viven en la base como data URL y deja en
 * su lugar la URL pública. Usa el mismo servicio que la API, así que las
 * claves y las validaciones son las mismas.
 *
 *   npm run db:migrate-photos              # migra
 *   npm run db:migrate-photos -- --dry-run # sólo cuenta
 *
 * Se puede repetir sin miedo: sólo toca filas que siguen empezando por
 * `data:`. Una foto que no pasa la validación se deja como está y se avisa.
 */
interface PhotoColumn {
  table: string;
  column: string;
  folder: PhotoFolder;
  /** SELECT que devuelve `id` y `business_id` de las filas por migrar. */
  pending: string;
}

const COLUMNS: PhotoColumn[] = [
  {
    table: 'business',
    column: 'photo',
    folder: 'business',
    pending: `SELECT id, id AS business_id FROM business WHERE photo LIKE 'data:%'`,
  },
  {
    table: 'resource',
    column: 'photo',
    folder: 'resources',
    pending: `SELECT id, business_id FROM resource WHERE photo LIKE 'data:%'`,
  },
  ...(['before_photo', 'after_photo'] as const).map((column) => ({
    table: 'resource_portfolio_item',
    column,
    folder: 'portfolio' as const,
    pending: `SELECT item.id, resource.business_id
      FROM resource_portfolio_item item
      JOIN resource ON resource.id = item.resource_id
      WHERE item.${column} LIKE 'data:%'`,
  })),
];

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const { connection, target } = await openConnection();
  const photos = new PhotoStorageService({
    get: (key: string, fallback?: unknown) => process.env[key] ?? fallback,
  } as ConfigService);

  if (!photos.enabled && !dryRun) {
    throw new Error(
      'Faltan STORAGE_* o PHOTO_PUBLIC_BASE_URL en el .env: no hay bucket al que subir.',
    );
  }

  let migrated = 0;
  let skipped = 0;

  try {
    for (const { table, column, folder, pending } of COLUMNS) {
      const [rows] = await connection.query<RowDataPacket[]>(pending);
      console.log(
        `[${target.database}] ${table}.${column}: ${rows.length} por migrar.`,
      );

      if (dryRun) continue;

      for (const { id, business_id: businessId } of rows) {
        // Una a una: cada foto puede pesar cientos de KB en base64.
        const [[row]] = await connection.query<RowDataPacket[]>(
          `SELECT ${column} AS photo FROM ${table} WHERE id = ?`,
          [id],
        );

        try {
          const url = await photos.upload(
            row.photo as string,
            businessId as string,
            folder,
          );
          await connection.query(
            `UPDATE ${table} SET ${column} = ? WHERE id = ? AND ${column} LIKE 'data:%'`,
            [url, id],
          );
          migrated++;
        } catch (error) {
          console.warn(
            `  ${table}.${column} ${id}: se deja en la base (${(error as Error).message})`,
          );
          skipped++;
        }
      }
    }
  } finally {
    await connection.end();
  }

  if (!dryRun) {
    console.log(
      `[${target.database}] ${migrated} foto(s) subida(s), ${skipped} sin migrar.`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
