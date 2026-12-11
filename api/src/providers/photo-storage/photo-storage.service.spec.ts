import type { ConfigService } from '@nestjs/config';

import { MAX_PHOTO_BYTES, parsePhotoDataUrl } from './photo-data-url';
import { PhotoStorageService } from './photo-storage.service';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

function dataUrl(bytes: Buffer, type = 'image/jpeg'): string {
  return `data:${type};base64,${bytes.toString('base64')}`;
}

function build(env: Record<string, string> = {}): PhotoStorageService {
  return new PhotoStorageService({
    get: (key: string, fallback?: unknown) => env[key] ?? fallback,
  } as unknown as ConfigService);
}

describe('parsePhotoDataUrl', () => {
  it('decide el tipo por los bytes, no por lo que declara el data URL', () => {
    expect(parsePhotoDataUrl(dataUrl(PNG, 'image/jpeg'))).toMatchObject({
      contentType: 'image/png',
      extension: 'png',
    });
  });

  it('rechaza lo que no es imagen, lo que no es data URL y lo que pasa del tope', () => {
    expect(
      parsePhotoDataUrl(dataUrl(Buffer.from('<svg></svg>'), 'image/svg+xml')),
    ).toBeNull();
    expect(parsePhotoDataUrl('https://example.com/foto.jpg')).toBeNull();

    const huge = Buffer.alloc(MAX_PHOTO_BYTES + 1);
    JPEG.copy(huge);
    expect(parsePhotoDataUrl(dataUrl(huge))).toBeNull();
  });
});

describe('PhotoStorageService sin bucket', () => {
  const photos = build();

  it('null quita la foto y la que ya tenía se queda', async () => {
    const current = 'data:image/jpeg;base64,/9j/4AAQ';

    await expect(
      photos.accept(null, new Set([current]), 'biz-1', 'business'),
    ).resolves.toBeNull();
    await expect(
      photos.accept(current, new Set([current]), 'biz-1', 'business'),
    ).resolves.toBe(current);
  });

  it('una foto nueva se guarda como data URL, igual que antes del bucket', async () => {
    const photo = dataUrl(JPEG);

    await expect(
      photos.accept(photo, new Set([null]), 'biz-1', 'resources'),
    ).resolves.toBe(photo);
  });

  it('no deja apuntar la foto a una URL que no es suya', async () => {
    await expect(
      photos.accept(
        'https://example.com/otra.jpg',
        new Set([null]),
        'biz-1',
        'business',
      ),
    ).rejects.toMatchObject({ code: 'PHOTO_INVALID' });
  });

  it('rechaza un data URL que no es imagen', async () => {
    await expect(
      photos.accept(
        dataUrl(Buffer.from('hola'), 'image/png'),
        new Set([null]),
        'biz-1',
        'portfolio',
      ),
    ).rejects.toMatchObject({ code: 'PHOTO_INVALID' });
  });
});

describe('PhotoStorageService con bucket', () => {
  const photos = build({
    STORAGE_ENDPOINT: 'https://cuenta.r2.cloudflarestorage.com',
    STORAGE_BUCKET: 'fotos',
    STORAGE_ACCESS_KEY_ID: 'id',
    STORAGE_SECRET_ACCESS_KEY: 'secreto',
    PHOTO_PUBLIC_BASE_URL: 'https://fotos.example.com/',
  });

  afterEach(() => jest.restoreAllMocks());

  it('sube a businesses/<negocio>/<carpeta>/ y devuelve la URL pública', async () => {
    const send = jest
      .spyOn(
        (photos as unknown as { client: { send: () => Promise<unknown> } })
          .client,
        'send',
      )
      .mockResolvedValue({});

    const url = await photos.upload(dataUrl(JPEG), 'biz-1', 'resources');

    expect(url).toMatch(
      /^https:\/\/fotos\.example\.com\/businesses\/biz-1\/resources\/[0-9a-f-]{36}\.jpg$/,
    );
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sólo borra las fotos de su propio bucket', async () => {
    const send = jest
      .spyOn(
        (photos as unknown as { client: { send: () => Promise<unknown> } })
          .client,
        'send',
      )
      .mockResolvedValue({});

    await photos.remove([
      null,
      'data:image/jpeg;base64,/9j/',
      'https://otro.example.com/businesses/biz-1/x.jpg',
      'https://fotos.example.com/businesses/biz-1/business/a.jpg',
    ]);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('un fallo al borrar no rompe la operación', async () => {
    jest
      .spyOn(
        (photos as unknown as { client: { send: () => Promise<unknown> } })
          .client,
        'send',
      )
      .mockRejectedValue(new Error('caído'));

    await expect(
      photos.remove(['https://fotos.example.com/businesses/biz-1/a.jpg']),
    ).resolves.toBeUndefined();
    await expect(photos.removeBusiness('biz-1')).resolves.toBeUndefined();
  });
});
