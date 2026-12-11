/** Tope por foto ya decodificada. Los clientes las comprimen antes de subirlas
 *  (unos 30–150 KB), así que esto sólo frena a quien se salte el compresor. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export interface PhotoFile {
  bytes: Buffer;
  contentType: string;
  extension: string;
}

/** Formatos que se aceptan y la firma con la que empieza cada archivo. */
const FORMATS = [
  {
    contentType: 'image/jpeg',
    extension: 'jpg',
    signature: [0xff, 0xd8, 0xff],
  },
  {
    contentType: 'image/png',
    extension: 'png',
    signature: [0x89, 0x50, 0x4e, 0x47],
  },
  {
    contentType: 'image/webp',
    extension: 'webp',
    // "RIFF"; el "WEBP" de los bytes 8–11 se comprueba aparte.
    signature: [0x52, 0x49, 0x46, 0x46],
  },
] as const;

const DATA_URL_PATTERN =
  /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i;

export function isDataUrl(value: string): boolean {
  return value.startsWith('data:');
}

/**
 * Decodifica el data URL que mandan la web y la app. El tipo se decide por
 * los bytes, no por lo que declara el data URL: el bucket sirve el archivo
 * con ese Content-Type a cualquiera, así que no puede ser otra cosa que una
 * imagen. Devuelve null si no es una imagen aceptable.
 */
export function parsePhotoDataUrl(value: string): PhotoFile | null {
  const match = DATA_URL_PATTERN.exec(value);

  if (!match) return null;

  const bytes = Buffer.from(match[2], 'base64');

  if (bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) return null;

  const format = FORMATS.find((candidate) =>
    candidate.signature.every((byte, index) => bytes[index] === byte),
  );

  if (!format) return null;

  if (
    format.contentType === 'image/webp' &&
    bytes.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    return null;
  }

  return {
    bytes,
    contentType: format.contentType,
    extension: format.extension,
  };
}
