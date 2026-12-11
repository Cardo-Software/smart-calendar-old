const DEFAULT_MAX_DIMENSION = 480;
const JPEG_QUALITY = 0.82;

/**
 * Redimensiona y comprime una imagen a un data URL JPEG antes de subirla:
 * la API la pasa al bucket de fotos y no acepta más de 2 MB, y cada foto se
 * descarga en cada visita, así que hay que llegar ya liviana (una foto de
 * cámara sin comprimir se iría a varios MB).
 *
 * `maxDimension` sube para las fotos que se muestran grandes —la del local
 * ocupa media pantalla— y se queda en el valor por defecto para los avatares.
 */
export function fileToCompressedDataUrl(
  file: File,
  maxDimension: number = DEFAULT_MAX_DIMENSION,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo.'));
    reader.onload = () => {
      const img = new Image();

      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
      };

      img.src = reader.result as string;
    };

    reader.readAsDataURL(file);
  });
}
