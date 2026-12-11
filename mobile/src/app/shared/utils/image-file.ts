/**
 * Una foto elegida desde el teléfono, lista para mandarla al backend.
 *
 * El backend la recibe como data URL, la sube al bucket de fotos y no acepta
 * más de 2 MB, así que hay que llegar ya liviana: la cámara de un móvil
 * entrega varios megas por foto, y además cada foto se descarga en cada
 * visita a la página del negocio. Aquí se reescala y se comprime antes de
 * salir, que es lo mismo que hace la web.
 */

const DEFAULT_MAX_DIMENSION = 480;
const JPEG_QUALITY = 0.82;

/**
 * `maxDimension` sube para las fotos que se ven grandes —la del local ocupa
 * media pantalla— y se queda en el valor por defecto para los avatares.
 */
export function fileToCompressedDataUrl(
  file: File,
  maxDimension: number = DEFAULT_MAX_DIMENSION,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () =>
      reject(reader.error ?? new Error('No se pudo leer el archivo.'));

    reader.onload = () => {
      const image = new Image();

      image.onerror = () => reject(new Error('El archivo no es una imagen.'));
      image.onload = () => {
        const scale = Math.min(
          1,
          maxDimension / Math.max(image.width, image.height),
        );
        const width = Math.round(image.width * scale);
        const height = Math.round(image.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d');

        if (!context) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }

        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
      };

      image.src = reader.result as string;
    };

    reader.readAsDataURL(file);
  });
}
