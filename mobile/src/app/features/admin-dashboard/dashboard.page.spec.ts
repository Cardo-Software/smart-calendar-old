import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import type { DashboardSummary } from '../../api/dashboard.types';
import { environment } from '../../../environments/environment';
import { DashboardPage } from './dashboard.page';

describe('DashboardPage', () => {
  let component: DashboardPage;
  let fixture: ComponentFixture<DashboardPage>;
  let http: HttpTestingController;

  const summary: DashboardSummary = {
    date: '2026-09-22',
    today: {
      total: 3,
      pending: 1,
      confirmed: 2,
      cancelled: 0,
      completed: 0,
      noShow: 0,
    },
    upcomingWeek: 7,
    nextBookings: [],
    occupancy: [
      { resourceId: 'r1', resourceName: 'Alan', bookedMinutes: 90, scheduledMinutes: 360 },
      { resourceId: 'r2', resourceName: 'Ana', bookedMinutes: 0, scheduledMinutes: 0 },
    ],
    newClientsThisMonth: 4,
    setup: {
      hasResources: true,
      hasServices: true,
      hasSchedule: false,
      hasLinkedServices: false,
    },
  };

  function expectSummary() {
    return http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/dashboard/summary`,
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

    // El dueño recién dado de alta: su negocio es el de la sesión.
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({
        id: 'a1',
        kind: 'ACCOUNT',
        role: 'OWNER',
        name: 'Luz Pérez',
        email: 'luz@example.com',
      }),
    );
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

    fixture = TestBed.createComponent(DashboardPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('pide el resumen al entrar', () => {
    expectSummary().flush(summary);

    expect(component.summary()).toEqual(summary);
    expect(component.isLoading()).toBe(false);
  });

  it('enseña los pasos de arranque mientras falte alguno', () => {
    expectSummary().flush(summary);

    expect(component.isSetupPending()).toBe(true);
    expect(component.setupSteps().map((step) => step.done)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it('con todo configurado, los pasos desaparecen', () => {
    expectSummary().flush({
      ...summary,
      setup: {
        hasResources: true,
        hasServices: true,
        hasSchedule: true,
        hasLinkedServices: true,
      },
    });

    expect(component.isSetupPending()).toBe(false);
  });

  it('calcula la ocupación sin dividir entre cero', () => {
    expectSummary().flush(summary);

    expect(component.occupancyPercent(summary.occupancy[0])).toBe(25);
    expect(component.occupancyPercent(summary.occupancy[1])).toBe(0);
  });

  it('abre una reserva en la agenda', () => {
    expectSummary().flush(summary);
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    component.openBooking('a1');

    expect(navigate).toHaveBeenCalledWith(['/admin/agenda'], {
      queryParams: { bookingId: 'a1' },
    });
  });

  it('da a mano el enlace público del negocio, el que se comparte', () => {
    expectSummary().flush(summary);
    fixture.detectChanges();

    const link = (fixture.nativeElement as HTMLElement).querySelector(
      '.public-link__url',
    );

    expect(component.publicUrl()).toBe(
      `${window.location.origin}/n/estetica-luz`,
    );
    expect(link?.getAttribute('href')).toBe(component.publicUrl());
  });

  it('ver como cliente abre la vista de cliente sin salir del panel', () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    expectSummary().flush(summary);

    component.openClientPreview();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/vista-cliente');
  });

  it('tras el alta saluda al dueño por su nombre', () => {
    fixture.componentRef.setInput('bienvenida', '1');
    expectSummary().flush(summary);
    fixture.detectChanges();

    const welcome = (fixture.nativeElement as HTMLElement).querySelector(
      '.dashboard-page__welcome',
    );

    expect(welcome?.textContent?.trim()).toBe('¡Bienvenido, Luz Pérez!');
  });
});
