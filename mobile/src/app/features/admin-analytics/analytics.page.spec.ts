import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SegmentCustomEvent } from '@ionic/angular/standalone';

import type { Analytics, AnalyticsPeriod } from '../../api/analytics.types';
import { environment } from '../../../environments/environment';
import { AnalyticsPage } from './analytics.page';

describe('AnalyticsPage', () => {
  let component: AnalyticsPage;
  let fixture: ComponentFixture<AnalyticsPage>;
  let http: HttpTestingController;

  const period = (from: string, to: string): AnalyticsPeriod => ({
    from,
    to,
    bookings: {
      total: 4,
      pending: 0,
      confirmed: 1,
      cancelled: 1,
      completed: 2,
      noShow: 0,
    },
    revenue: {
      earned: 300,
      expected: 150,
      lostToNoShows: 0,
      lostToCancellations: 150,
      averageTicket: 150,
    },
    occupancy: { bookedMinutes: 120, scheduledMinutes: 480 },
  });

  const analytics: Analytics = {
    current: period('2026-09-01', '2026-09-30'),
    previous: period('2026-08-02', '2026-08-31'),
    granularity: 'DAY',
    series: [],
    heatmap: Array.from({ length: 7 }, () => new Array<number>(24).fill(0)),
    resources: [
      {
        resourceId: 'r1',
        name: 'Alan',
        bookings: 3,
        completed: 2,
        noShow: 0,
        cancelled: 1,
        revenue: 300,
        bookedMinutes: 120,
        scheduledMinutes: 480,
      },
    ],
    zones: [],
    services: [
      {
        serviceId: 's1',
        name: 'Corte',
        bookings: 3,
        completed: 2,
        revenue: 300,
      },
    ],
  };

  function expectAnalytics() {
    return http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/analytics`,
    );
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.business',
      JSON.stringify({
        id: 'n1',
        slug: 'estetica-luz',
        name: 'Estética Luz',
        type: 'SALON',
        timezone: 'America/Mexico_City',
      }),
    );

    fixture = TestBed.createComponent(AnalyticsPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('pide los últimos 30 días al entrar', () => {
    const request = expectAnalytics();
    const from = request.request.params.get('from') ?? '';
    const to = request.request.params.get('to') ?? '';

    request.flush(analytics);

    const days =
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
        86_400_000 +
      1;
    expect(days).toBe(30);
    expect(component.analytics()).toEqual(analytics);
    expect(component.isLoading()).toBe(false);
  });

  it('enseña las cifras del período y el dinero fuera de los restaurantes', () => {
    expectAnalytics().flush(analytics);

    expect(component.bookingKpis().map((item) => item.value)).toEqual([
      '4',
      '2',
      '0%',
      '25%',
      '25%',
    ]);
    expect(component.withRevenue()).toBe(true);
  });

  it('cambiar de período vuelve a pedir', () => {
    expectAnalytics().flush(analytics);

    component.choosePreset({
      detail: { value: '7d' },
    } as unknown as SegmentCustomEvent);

    const request = expectAnalytics();
    expect(request.request.params.get('from')).not.toBe(analytics.current.from);
    request.flush(analytics);
    expect(component.preset()).toBe('7d');
  });

  it('si falla, avisa', () => {
    expectAnalytics().flush(
      { error: { code: 'INTERNAL', message: 'Se cayó' } },
      { status: 500, statusText: 'Error' },
    );

    expect(component.errorMessage()).not.toBeNull();
    expect(component.isLoading()).toBe(false);
  });
});
