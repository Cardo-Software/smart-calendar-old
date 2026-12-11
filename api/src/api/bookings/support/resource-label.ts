import { BusinessType } from '../../../domain/smart_calendar/entities';

/**
 * Cómo llama cada giro a lo que se reserva, para los correos. La web tiene
 * su propio preset por vertical; aquí sólo hace falta el singular.
 */
const RESOURCE_LABELS: Record<BusinessType, string> = {
  BARBERSHOP: 'Barbero',
  SALON: 'Estilista',
  SPA: 'Terapeuta',
  CLINIC: 'Profesional',
  RESTAURANT: 'Mesa',
  OTHER: 'Recurso',
};

export function resourceLabelFor(type: BusinessType): string {
  return RESOURCE_LABELS[type];
}
