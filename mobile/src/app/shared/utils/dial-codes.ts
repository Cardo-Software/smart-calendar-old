export interface DialCode {
  label: string;
  value: string;
}

/** Mismas ladas que ofrece la web, en el mismo orden. */
export const DIAL_CODES: DialCode[] = [
  { label: '🇲🇽 +52', value: '+52' },
  { label: '🇺🇸 +1', value: '+1' },
  { label: '🇬🇹 +502', value: '+502' },
  { label: '🇨🇴 +57', value: '+57' },
  { label: '🇦🇷 +54', value: '+54' },
  { label: '🇪🇸 +34', value: '+34' },
];

export const DEFAULT_DIAL_CODE = DIAL_CODES[0].value;

/**
 * Separa un teléfono completo (p.ej. "+528892763493") en lada y número local,
 * probando primero la lada más larga para no confundir "+1" con el prefijo de
 * otra lada que también empiece por 1.
 */
export function splitPhone(fullPhone: string): {
  dialCode: string;
  phone: string;
} {
  const sortedByLength = [...DIAL_CODES].sort(
    (a, b) => b.value.length - a.value.length,
  );
  const match = sortedByLength.find((dialCode) =>
    fullPhone.startsWith(dialCode.value),
  );

  if (!match) {
    return { dialCode: DEFAULT_DIAL_CODE, phone: fullPhone.replace(/^\+/, '') };
  }

  return { dialCode: match.value, phone: fullPhone.slice(match.value.length) };
}
