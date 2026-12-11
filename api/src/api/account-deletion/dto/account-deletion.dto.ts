import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Pedir la baja exige la contraseña si se tiene una: una sesión robada no
 * basta. Quien sólo entra con el código confirma con el enlace del correo.
 */
export class DeletionPasswordDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}

/** El token del enlace del correo. */
export class ConfirmDeletionDto {
  @IsString()
  @MinLength(20)
  token!: string;
}

/**
 * Qué pasó al pedir la baja. Con correo confirmado se manda el enlace y la
 * baja espera a que lo abra; sin él (cliente sin correo) se hace ya.
 */
export type DeletionRequestResult =
  { status: 'EMAIL_SENT'; email: string } | { status: 'DELETED' };
