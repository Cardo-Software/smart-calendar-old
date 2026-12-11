import type { Observable } from 'rxjs';

export interface BarberView {
  id: string;
  name: string;
  specialty: string | null;
  /** Data URL (base64) de la foto de perfil, o null si no tiene. */
  photo: string | null;
}

export interface NextAvailableSlot {
  date: string;
  startTime: string;
  serviceId: string;
  serviceName: string;
}

export interface ScheduleEntry {
  /** 0 = domingo … 6 = sábado, igual que Date.getDay(). */
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface BarberDetailView extends BarberView {
  schedule: ScheduleEntry[];
}

export interface CreateBarberRequest {
  name: string;
  specialty?: string | null;
}

export interface UpdateBarberRequest {
  name?: string;
  specialty?: string | null;
  photo?: string | null;
}

export interface ReplaceScheduleRequest {
  entries: ScheduleEntry[];
}

/** Par de fotos antes/después que muestra el trabajo del barbero. */
export interface PortfolioItem {
  id: string;
  beforePhoto: string;
  afterPhoto: string;
}

export interface ReplacePortfolioRequest {
  items: { beforePhoto: string; afterPhoto: string }[];
}

export abstract class BarbersApi {
  abstract list(): Observable<BarberView[]>;
  abstract getById(barberId: string): Observable<BarberDetailView>;
  abstract create(request: CreateBarberRequest): Observable<BarberView>;
  abstract update(
    barberId: string,
    request: UpdateBarberRequest,
  ): Observable<BarberView>;
  abstract replaceSchedule(
    barberId: string,
    request: ReplaceScheduleRequest,
  ): Observable<ScheduleEntry[]>;
  abstract getNextAvailableSlot(
    barberId: string,
  ): Observable<NextAvailableSlot | null>;
  abstract getPortfolio(barberId: string): Observable<PortfolioItem[]>;
  abstract replacePortfolio(
    barberId: string,
    request: ReplacePortfolioRequest,
  ): Observable<PortfolioItem[]>;
}
