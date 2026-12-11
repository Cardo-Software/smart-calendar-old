import type { Observable } from 'rxjs';

export interface AvailabilitySlot {
  startTime: string;
  endTime: string;
}

export interface AvailabilityView {
  date: string;
  barberId: string;
  serviceId: string;
  durationMinutes: number;
  slots: AvailabilitySlot[];
}

export abstract class AvailabilityApi {
  abstract get(
    barberId: string,
    date: string,
    serviceId: string,
  ): Observable<AvailabilityView>;
}
