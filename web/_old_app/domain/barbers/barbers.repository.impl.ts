import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  BarberDetailView,
  BarbersApi,
  BarberView,
  CreateBarberRequest,
  NextAvailableSlot,
  PortfolioItem,
  ReplacePortfolioRequest,
  ReplaceScheduleRequest,
  ScheduleEntry,
  UpdateBarberRequest,
} from '../../api/barbers.api';
import { BarbersRepository } from './barbers.repository';

@Injectable({ providedIn: 'root' })
export class BarbersRepositoryImpl extends BarbersRepository {
  private readonly api = inject(BarbersApi);

  list(): Observable<BarberView[]> {
    return this.api.list();
  }

  getById(barberId: string): Observable<BarberDetailView> {
    return this.api.getById(barberId);
  }

  create(request: CreateBarberRequest): Observable<BarberView> {
    return this.api.create(request);
  }

  update(barberId: string, request: UpdateBarberRequest): Observable<BarberView> {
    return this.api.update(barberId, request);
  }

  replaceSchedule(
    barberId: string,
    request: ReplaceScheduleRequest,
  ): Observable<ScheduleEntry[]> {
    return this.api.replaceSchedule(barberId, request);
  }

  getNextAvailableSlot(barberId: string): Observable<NextAvailableSlot | null> {
    return this.api.getNextAvailableSlot(barberId);
  }

  getPortfolio(barberId: string): Observable<PortfolioItem[]> {
    return this.api.getPortfolio(barberId);
  }

  replacePortfolio(
    barberId: string,
    request: ReplacePortfolioRequest,
  ): Observable<PortfolioItem[]> {
    return this.api.replacePortfolio(barberId, request);
  }
}
