import type { AppointmentStatus } from '../../api/appointments.api';

/** Color y texto en español para cada estado de cita, consistentes en toda la app. */
const STATUS_META: Record<AppointmentStatus, { label: string; severity: 'warn' | 'success' | 'danger' }> = {
  PENDING: { label: 'Pendiente', severity: 'warn' },
  CONFIRMED: { label: 'Confirmada', severity: 'success' },
  CANCELLED: { label: 'Cancelada', severity: 'danger' },
};

export function appointmentStatusLabel(status: AppointmentStatus): string {
  return STATUS_META[status].label;
}

export function appointmentStatusSeverity(
  status: AppointmentStatus,
): 'warn' | 'success' | 'danger' {
  return STATUS_META[status].severity;
}
