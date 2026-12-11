import type { Observable } from 'rxjs';

import type {
  BarberDetailView,
  BarberView,
  CreateBarberRequest,
  NextAvailableSlot,
  PortfolioItem,
  ReplacePortfolioRequest,
  ReplaceScheduleRequest,
  ScheduleEntry,
  UpdateBarberRequest,
} from '../../api/barbers.api';

export abstract class BarbersRepository {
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
