const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

/**
 * Convierte un TTL de configuración ("15m", "7d", "3600") a segundos.
 *
 * jsonwebtoken tipa `expiresIn` como número o literal de plantilla de `ms`,
 * así que un string de entorno no encaja. Parsear aquí, además, hace que un
 * TTL mal escrito reviente al arrancar y no en la primera petición.
 */
export function parseDurationToSeconds(value: string, envKey: string): number {
  const match = /^(\d+)([smhd])?$/.exec(value.trim());

  if (!match) {
    throw new Error(
      `${envKey} inválido: "${value}". Formatos válidos: 3600, 15m, 12h, 7d.`,
    );
  }

  const amount = Number(match[1]);
  const unit = match[2] ?? 's';

  return amount * UNIT_SECONDS[unit];
}
