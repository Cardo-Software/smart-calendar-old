import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';

/**
 * Hashing de contraseñas. Aísla bcrypt de los casos de uso para poder
 * sustituir el algoritmo sin tocarlos.
 */
@Injectable()
export class PasswordService {
  private static readonly SALT_ROUNDS = 10;

  /**
   * Hash de referencia contra el que comparar cuando el usuario no existe,
   * para que el login tarde lo mismo exista o no y no filtre qué usuarios
   * están dados de alta. Corresponde a una contraseña aleatoria descartada.
   */
  private static readonly DUMMY_HASH =
    '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

  async hash(plainPassword: string): Promise<string> {
    return hash(plainPassword, PasswordService.SALT_ROUNDS);
  }

  async verify(plainPassword: string, passwordHash: string): Promise<boolean> {
    return compare(plainPassword, passwordHash);
  }

  /**
   * Para acciones con sesión que piden la contraseña (cambiarla, cambiar el
   * correo, darse de baja): quien no tiene contraseña entra sólo con el
   * código del correo y no tiene nada que demostrar aquí.
   */
  async verifyIfSet(
    plainPassword: string | undefined,
    passwordHash: string | null,
  ): Promise<boolean> {
    if (passwordHash === null) {
      return true;
    }

    return !!plainPassword && compare(plainPassword, passwordHash);
  }

  /** Consume el mismo tiempo que `verify` y siempre falla. */
  async verifyAgainstDummy(plainPassword: string): Promise<void> {
    await compare(plainPassword, PasswordService.DUMMY_HASH);
  }
}
