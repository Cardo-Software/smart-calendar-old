import { randomUUID } from 'node:crypto';

import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { ErrorCode, ValidationException } from '../../api/common/exceptions';
import { isDataUrl, parsePhotoDataUrl } from './photo-data-url';

/** Carpeta dentro de la del negocio: sólo para ordenar el bucket. */
export type PhotoFolder = 'business' | 'resources' | 'portfolio';

/**
 * Fotos en un bucket compatible con S3 (Cloudflare R2 en desarrollo y
 * producción). La base guarda la URL pública completa, así que las vistas
 * y los clientes no saben de dónde sale la foto.
 *
 * Cada foto vive en `businesses/<negocio>/<carpeta>/<uuid>.<ext>` y nunca se
 * sobrescribe: cambiarla sube otra y borra la vieja. Por eso se sirve con
 * caché de un año.
 *
 * Sin bucket configurado (una PC sin credenciales, un entorno aún sin
 * migrar) degrada a lo de antes: guarda el data URL tal cual en la base.
 */
@Injectable()
export class PhotoStorageService {
  private readonly logger = new Logger(PhotoStorageService.name);
  private readonly client: S3Client | null;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(config: ConfigService) {
    const endpoint = config.get<string>('STORAGE_ENDPOINT')?.trim();
    const accessKeyId = config.get<string>('STORAGE_ACCESS_KEY_ID')?.trim();
    const secretAccessKey = config
      .get<string>('STORAGE_SECRET_ACCESS_KEY')
      ?.trim();

    this.bucket = config.get<string>('STORAGE_BUCKET', '').trim();
    this.publicBaseUrl = config
      .get<string>('PHOTO_PUBLIC_BASE_URL', '')
      .trim()
      .replace(/\/+$/, '');

    const configured =
      !!endpoint &&
      !!accessKeyId &&
      !!secretAccessKey &&
      !!this.bucket &&
      !!this.publicBaseUrl;

    this.client = configured
      ? new S3Client({
          endpoint,
          region: config.get<string>('STORAGE_REGION', 'auto'),
          credentials: { accessKeyId, secretAccessKey },
          forcePathStyle: true,
          // R2 no acepta todas las sumas de verificación que el SDK manda por
          // defecto desde la 3.729: sólo se calculan cuando la operación las
          // exige.
          requestChecksumCalculation: 'WHEN_REQUIRED',
          responseChecksumValidation: 'WHEN_REQUIRED',
        })
      : null;

    if (!this.client) {
      this.logger.warn(
        'Bucket de fotos no configurado (STORAGE_* y PHOTO_PUBLIC_BASE_URL): las fotos se guardan como data URL en la base.',
      );
    }
  }

  get enabled(): boolean {
    return this.client !== null;
  }

  /** Si la URL es de una foto de este bucket. */
  isStored(value: string): boolean {
    return this.enabled && value.startsWith(`${this.publicBaseUrl}/`);
  }

  /**
   * Convierte lo que mandó el cliente en lo que se guarda en la base:
   *
   * - `null` quita la foto.
   * - Un valor de `kept` (la foto que ya tenía) se queda como está: la web y
   *   la app reenvían la URL actual al guardar el resto del formulario.
   * - Un data URL se sube y se devuelve su URL pública.
   *
   * Cualquier otra cosa se rechaza, para que nadie apunte la foto de su
   * negocio a una URL externa o a la de otro negocio.
   */
  async accept(
    value: string | null,
    kept: ReadonlySet<string | null>,
    businessId: string,
    folder: PhotoFolder,
  ): Promise<string | null> {
    if (value === null || kept.has(value)) return value;

    if (!isDataUrl(value)) throw PhotoStorageService.invalid();

    return this.upload(value, businessId, folder);
  }

  /** Sube un data URL y devuelve la URL pública (o el data URL sin bucket). */
  async upload(
    dataUrl: string,
    businessId: string,
    folder: PhotoFolder,
  ): Promise<string> {
    const photo = parsePhotoDataUrl(dataUrl);

    if (!photo) throw PhotoStorageService.invalid();

    if (!this.client) return dataUrl;

    const key = `businesses/${businessId}/${folder}/${randomUUID()}.${photo.extension}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: photo.bytes,
        ContentType: photo.contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return `${this.publicBaseUrl}/${key}`;
  }

  /**
   * Borra fotos que ya no usa nadie. Nunca lanza: la operación que las dejó
   * huérfanas ya se guardó, y un archivo de más en el bucket no rompe nada.
   * Ignora data URLs y URLs de otro bucket.
   */
  async remove(values: Iterable<string | null>): Promise<void> {
    if (!this.client) return;

    for (const value of values) {
      if (!value || !this.isStored(value)) continue;

      const key = value.slice(this.publicBaseUrl.length + 1);

      try {
        await this.client.send(
          new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
        );
      } catch (error) {
        this.logger.warn(
          `No se pudo borrar la foto ${key}: ${(error as Error).message}`,
        );
      }
    }
  }

  /** Borra todas las fotos de un negocio (al eliminarlo). Nunca lanza. */
  async removeBusiness(businessId: string): Promise<void> {
    if (!this.client) return;

    const prefix = `businesses/${businessId}/`;

    try {
      let token: string | undefined;

      do {
        const page = await this.client.send(
          new ListObjectsV2Command({
            Bucket: this.bucket,
            Prefix: prefix,
            ContinuationToken: token,
          }),
        );
        const keys = (page.Contents ?? []).flatMap((object) =>
          object.Key ? [{ Key: object.Key }] : [],
        );

        if (keys.length > 0) {
          await this.client.send(
            new DeleteObjectsCommand({
              Bucket: this.bucket,
              Delete: { Objects: keys, Quiet: true },
            }),
          );
        }

        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
    } catch (error) {
      this.logger.warn(
        `No se pudieron borrar las fotos de ${prefix}: ${(error as Error).message}`,
      );
    }
  }

  static invalid(): ValidationException {
    return new ValidationException(
      ErrorCode.PHOTO_INVALID,
      'La foto no es válida. Usa una imagen JPG, PNG o WebP de menos de 2 MB.',
    );
  }
}
