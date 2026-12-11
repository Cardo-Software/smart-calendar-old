/**
 * Zonas horarias que ofrece el alta, las mismas que la web. Todo lo que el
 * negocio ve como "ahora" —el día de hoy en la agenda, los huecos libres— se
 * calcula en SU zona, nunca en la del teléfono de quien mira.
 */
export interface TimezoneOption {
  value: string;
  label: string;
}

const NAMES: Record<string, string> = {
  'America/Mexico_City': 'Ciudad de México · Centro',
  'America/Mazatlan': 'Mazatlán · Pacífico',
  'America/Chihuahua': 'Chihuahua',
  'America/Hermosillo': 'Hermosillo · Sonora',
  'America/Tijuana': 'Tijuana · Baja California',
  'America/Cancun': 'Cancún · Quintana Roo',
  'America/Monterrey': 'Monterrey',
  'America/Guatemala': 'Guatemala',
  'America/Costa_Rica': 'Costa Rica',
  'America/Bogota': 'Bogotá',
  'America/Lima': 'Lima',
  'America/Santiago': 'Santiago de Chile',
  'America/Argentina/Buenos_Aires': 'Buenos Aires',
  'America/New_York': 'Nueva York',
  'America/Los_Angeles': 'Los Ángeles',
  'Europe/Madrid': 'Madrid',
  UTC: 'UTC',
};

const TIMEZONES = Object.keys(NAMES);

const DEFAULT_TIMEZONE = 'America/Mexico_City';

/** "GMT-7" hoy en esa zona; cambia solo con el horario de verano. */
function offsetLabel(timeZone: string, at: Date): string {
  try {
    const part = new Intl.DateTimeFormat('es-MX', {
      timeZone,
      timeZoneName: 'shortOffset',
    })
      .formatToParts(at)
      .find((item) => item.type === 'timeZoneName');

    return part?.value ?? '';
  } catch {
    return '';
  }
}

/** Las opciones del selector, con su desfase de hoy: "Mazatlán · Pacífico (GMT-7)". */
export function timezoneOptions(at: Date = new Date()): TimezoneOption[] {
  return TIMEZONES.map((value) => {
    const offset = offsetLabel(value, at);

    return {
      value,
      label: offset ? `${NAMES[value]} (${offset})` : NAMES[value],
    };
  });
}

/** La zona del teléfono si está en la lista; si no, la del centro de México. */
export function guessTimezone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    return TIMEZONES.includes(zone) ? zone : DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}
