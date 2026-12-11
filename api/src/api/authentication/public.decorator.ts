import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'auth:isPublic';

/**
 * Exime a la ruta de JwtGuard y RolesGuard.
 *
 * Los guards son globales, así que todo endpoint nace protegido: abrir uno es
 * un acto explícito y visible en el código.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
