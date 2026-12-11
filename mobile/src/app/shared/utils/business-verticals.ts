import {
  briefcase,
  briefcaseOutline,
  cut,
  cutOutline,
  leaf,
  leafOutline,
  medkit,
  medkitOutline,
  restaurant,
  restaurantOutline,
  sparkles,
  sparklesOutline,
} from 'ionicons/icons';

import type { BusinessType } from '../../api/auth.types';
import type { ResourceKind } from '../../api/resources.types';

/**
 * Los iconos de todos los giros, para `addIcons`: una pantalla que pinta el
 * del negocio no sabe de antemano cuál le va a tocar.
 */
export const VERTICAL_ICONS = {
  briefcaseOutline,
  cutOutline,
  leafOutline,
  medkitOutline,
  restaurantOutline,
  sparklesOutline,
};

/** Los mismos, rellenos: los de la pestaña elegida (`iconSelected`). */
export const VERTICAL_ICONS_SELECTED = {
  briefcase,
  cut,
  leaf,
  medkit,
  restaurant,
  sparkles,
};

/** Un giro de negocio tal y como se enseña: nombre, a quién sirve y su icono. */
export interface BusinessVertical {
  type: BusinessType;
  name: string;
  hint: string;
  /**
   * Cómo se llama quien (o lo que) se reserva, en singular y en plural. Es el
   * vocabulario de la web: "Barbero", "Estilista", "Mesa"…
   */
  resourceOne: string;
  resourceMany: string;
  /** El alta de uno, con su género: "Nuevo barbero", "Nueva mesa". */
  resourceNew: string;
  /** Lo que va bajo el nombre de un recurso: "Especialidad", "Ubicación"… */
  resourceDescriptionLabel: string;
  /** Un ejemplo de eso mismo, para el placeholder. */
  resourceDescriptionExample: string;
  /**
   * Qué es lo que se reserva. Una mesa (o una sala) lleva capacidad, y el
   * backend no la da de alta sin ella.
   */
  resourceKind: ResourceKind;
  /**
   * Fotos antes/después en la ficha del recurso: tienen sentido con un corte
   * o un tinte, no con una consulta ni con una mesa. Igual que en la web.
   */
  showsPortfolio: boolean;
  /** Nombre de ionicon; hay que registrarlo con `addIcons` donde se pinte. */
  icon: string;
  /** El mismo, relleno: el de la pestaña cuando está elegida. */
  iconSelected: string;
}

/**
 * Los giros que acepta el alta, en el orden de la web. Los usan la portada,
 * para decir a quién sirve el producto, y el primer paso del alta, para
 * elegir el propio.
 */
export const BUSINESS_VERTICALS: readonly BusinessVertical[] = [
  {
    type: 'BARBERSHOP',
    name: 'Barbería',
    hint: 'Barberos, cortes y barba, fotos antes/después.',
    resourceOne: 'Barbero',
    resourceMany: 'Barberos',
    resourceNew: 'Nuevo barbero',
    resourceDescriptionLabel: 'Especialidad',
    resourceDescriptionExample: 'Degradados, barba…',
    resourceKind: 'STAFF',
    showsPortfolio: true,
    icon: 'cut-outline',
    iconSelected: 'cut',
  },
  {
    type: 'SALON',
    name: 'Estética / Salón',
    hint: 'Estilistas, color, uñas, tratamientos.',
    resourceOne: 'Estilista',
    resourceMany: 'Estilistas',
    resourceNew: 'Nuevo estilista',
    resourceDescriptionLabel: 'Especialidad',
    resourceDescriptionExample: 'Color, uñas, peinados…',
    resourceKind: 'STAFF',
    showsPortfolio: true,
    icon: 'sparkles-outline',
    iconSelected: 'sparkles',
  },
  {
    type: 'SPA',
    name: 'Spa',
    hint: 'Terapeutas, masajes, cabinas.',
    resourceOne: 'Terapeuta',
    resourceMany: 'Terapeutas',
    resourceNew: 'Nuevo terapeuta',
    resourceDescriptionLabel: 'Especialidad',
    resourceDescriptionExample: 'Masajes, faciales…',
    resourceKind: 'STAFF',
    showsPortfolio: false,
    icon: 'leaf-outline',
    iconSelected: 'leaf',
  },
  {
    type: 'CLINIC',
    name: 'Clínica / Consultorio',
    hint: 'Consultas por profesional y duración.',
    resourceOne: 'Profesional',
    resourceMany: 'Profesionales',
    resourceNew: 'Nuevo profesional',
    resourceDescriptionLabel: 'Especialidad',
    resourceDescriptionExample: 'Medicina general, nutrición…',
    resourceKind: 'STAFF',
    showsPortfolio: false,
    icon: 'medkit-outline',
    iconSelected: 'medkit',
  },
  {
    type: 'RESTAURANT',
    name: 'Restaurante',
    hint: 'Mesas con capacidad y reservas por comensales.',
    resourceOne: 'Mesa',
    resourceMany: 'Mesas',
    resourceNew: 'Nueva mesa',
    resourceDescriptionLabel: 'Ubicación',
    resourceDescriptionExample: 'Terraza, junto a la ventana…',
    resourceKind: 'TABLE',
    showsPortfolio: false,
    icon: 'restaurant-outline',
    iconSelected: 'restaurant',
  },
  {
    type: 'OTHER',
    name: 'Otro negocio',
    hint: 'Cualquier servicio que se reserve por hora.',
    resourceOne: 'Recurso',
    resourceMany: 'Recursos',
    resourceNew: 'Nuevo recurso',
    resourceDescriptionLabel: 'Descripción',
    resourceDescriptionExample: 'Lo que lo distingue…',
    resourceKind: 'STAFF',
    showsPortfolio: false,
    icon: 'briefcase-outline',
    iconSelected: 'briefcase',
  },
];

/** El giro de `type`; uno desconocido se trata como "Otro negocio". */
export function businessVertical(type: BusinessType | undefined): BusinessVertical {
  const byType = (wanted: BusinessType) =>
    BUSINESS_VERTICALS.find((vertical) => vertical.type === wanted);

  return (type && byType(type)) || byType('OTHER')!;
}
