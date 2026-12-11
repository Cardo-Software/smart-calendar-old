import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  BarberDetailView,
  BarberView,
  BarbersApi,
  CreateBarberRequest,
  NextAvailableSlot,
  PortfolioItem,
  ReplacePortfolioRequest,
  ReplaceScheduleRequest,
  ScheduleEntry,
  UpdateBarberRequest,
} from '../../api/barbers.api';
import { API_BASE_URL } from '../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class BarbersService extends BarbersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/barbers`;

  list(): Observable<BarberView[]> {
    return this.http.get<BarberView[]>(this.baseUrl);
  }

  getById(barberId: string): Observable<BarberDetailView> {
    return this.http.get<BarberDetailView>(`${this.baseUrl}/${barberId}`);
  }

  create(request: CreateBarberRequest): Observable<BarberView> {
    return this.http.post<BarberView>(this.baseUrl, request);
  }

  update(barberId: string, request: UpdateBarberRequest): Observable<BarberView> {
    return this.http.patch<BarberView>(`${this.baseUrl}/${barberId}`, request);
  }

  replaceSchedule(
    barberId: string,
    request: ReplaceScheduleRequest,
  ): Observable<ScheduleEntry[]> {
    return this.http.patch<ScheduleEntry[]>(
      `${this.baseUrl}/${barberId}/schedule`,
      request,
    );
  }

  getNextAvailableSlot(barberId: string): Observable<NextAvailableSlot | null> {
    return this.http.get<NextAvailableSlot | null>(
      `${this.baseUrl}/${barberId}/next-available`,
    );
  }

  getPortfolio(barberId: string): Observable<PortfolioItem[]> {
    return this.http.get<PortfolioItem[]>(
      `${this.baseUrl}/${barberId}/portfolio`,
    );
  }

  replacePortfolio(
    barberId: string,
    request: ReplacePortfolioRequest,
  ): Observable<PortfolioItem[]> {
    return this.http.patch<PortfolioItem[]>(
      `${this.baseUrl}/${barberId}/portfolio`,
      request,
    );
  }
}
