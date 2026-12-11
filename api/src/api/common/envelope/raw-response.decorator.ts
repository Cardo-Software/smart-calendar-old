import { SetMetadata } from '@nestjs/common';

export const IS_RAW_RESPONSE_KEY = 'http:isRawResponse';

/**
 * Exime al endpoint del envelope { data, meta }.
 *
 * Lo necesitan las rutas que devuelven algo que no es JSON de la API: por
 * ejemplo la página HTML que ve el cliente al pulsar un enlace del correo.
 */
export const RawResponse = () => SetMetadata(IS_RAW_RESPONSE_KEY, true);
