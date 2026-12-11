import type { BusinessType } from '../../core/domain/business/business.models';

const KEY = 'smartcalendar.signupDraft';

/**
 * Lo escrito en el alta del negocio, para no perderlo al recargar o al volver
 * desde otra página. Nunca la contraseña. sessionStorage: muere con la
 * pestaña, y en un equipo compartido no queda a la vista del siguiente.
 */
export interface SignupDraft {
  businessType: BusinessType | null;
  businessName: string;
  slug: string;
  slugTouched: boolean;
  timezone: string;
  address: string;
  phone: string;
  ownerName: string;
  email: string;
}

export function readSignupDraft(): Partial<SignupDraft> | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;

    return parsed && typeof parsed === 'object' ? (parsed as Partial<SignupDraft>) : null;
  } catch {
    return null;
  }
}

export function saveSignupDraft(draft: SignupDraft): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Sin almacenamiento el alta sigue funcionando; sólo no sobrevive a recargar.
  }
}

export function clearSignupDraft(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nada que limpiar
  }
}
