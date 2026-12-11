import type { BusinessType, ResourceKind } from './business.models';

/**
 * Qué cambia en la interfaz según el giro del negocio. Las plantillas nunca
 * condicionan por `business.type` directamente: consultan el preset.
 *
 * Las etiquetas viven aquí, así el mismo panel dice "Barberos" o "Mesas"
 * según quién esté dentro.
 */
export interface VerticalPreset {
  type: BusinessType;
  /** Nombre del giro: "Barbería", "Restaurante"… */
  name: string;
  /** Cómo se llama el recurso reservable, en singular y plural. */
  resourceOne: string;
  resourceMany: string;
  /** Icono PrimeIcons de la tarjeta del onboarding y del sidebar. Debe existir
   *  en la versión instalada de primeicons (no hay `pi-scissors`, p. ej.). */
  icon: string;
  resourceKind: ResourceKind;
  /** Fotos antes/después en la ficha del recurso. */
  showsPortfolio: boolean;
  /** La reserva pide número de personas y la mesa tiene capacidad. */
  asksPartySize: boolean;
  /** El recurso lleva foto de perfil (los profesionales sí, las mesas no). */
  showsResourcePhoto: boolean;
}

const PRESETS: Record<BusinessType, VerticalPreset> = {
  BARBERSHOP: {
    type: 'BARBERSHOP',
    name: 'Barbería',
    resourceOne: 'Barbero',
    resourceMany: 'Barberos',
    icon: 'pi pi-user-edit',
    resourceKind: 'STAFF',
    showsPortfolio: true,
    asksPartySize: false,
    showsResourcePhoto: true,
  },
  SALON: {
    type: 'SALON',
    name: 'Estética / Salón',
    resourceOne: 'Estilista',
    resourceMany: 'Estilistas',
    icon: 'pi pi-sparkles',
    resourceKind: 'STAFF',
    showsPortfolio: true,
    asksPartySize: false,
    showsResourcePhoto: true,
  },
  SPA: {
    type: 'SPA',
    name: 'Spa',
    resourceOne: 'Terapeuta',
    resourceMany: 'Terapeutas',
    icon: 'pi pi-sun',
    resourceKind: 'STAFF',
    showsPortfolio: false,
    asksPartySize: false,
    showsResourcePhoto: true,
  },
  CLINIC: {
    type: 'CLINIC',
    name: 'Clínica / Consultorio',
    resourceOne: 'Profesional',
    resourceMany: 'Profesionales',
    icon: 'pi pi-heart',
    resourceKind: 'STAFF',
    showsPortfolio: false,
    asksPartySize: false,
    showsResourcePhoto: true,
  },
  RESTAURANT: {
    type: 'RESTAURANT',
    name: 'Restaurante',
    resourceOne: 'Mesa',
    resourceMany: 'Mesas',
    icon: 'pi pi-shop',
    resourceKind: 'TABLE',
    showsPortfolio: false,
    asksPartySize: true,
    showsResourcePhoto: false,
  },
  OTHER: {
    type: 'OTHER',
    name: 'Otro negocio',
    resourceOne: 'Recurso',
    resourceMany: 'Recursos',
    icon: 'pi pi-briefcase',
    resourceKind: 'STAFF',
    showsPortfolio: false,
    asksPartySize: false,
    showsResourcePhoto: true,
  },
};

export function verticalPreset(type: BusinessType): VerticalPreset {
  return PRESETS[type];
}

/** Etiqueta del recurso en singular/plural: "Estilista" / "Estilistas". */
export function resourceLabel(type: BusinessType, plural: boolean): string {
  const preset = PRESETS[type];

  return plural ? preset.resourceMany : preset.resourceOne;
}
