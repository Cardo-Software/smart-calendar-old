import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type {
  SelectCustomEvent,
  ToggleCustomEvent,
} from '@ionic/angular/standalone';

import type { ActorRole } from '../../api/auth.types';
import type { OpeningHours } from '../../api/business.types';
import type { TableZone } from '../../api/table-zones.types';
import { environment } from '../../../environments/environment';
import { OpeningHoursPage } from './opening-hours.page';

describe('OpeningHoursPage', () => {
  let component: OpeningHoursPage;
  let fixture: ComponentFixture<OpeningHoursPage>;
  let http: HttpTestingController;

  const url = `${environment.apiUrl}/business/opening-hours`;
  const saved: OpeningHours = {
    weekdays: [2, 3, 4, 5, 6, 0],
    opensAt: '13:00',
    closesAt: '23:30',
    tableCount: 3,
  };

  const select = (value: string) =>
    ({ detail: { value } }) as unknown as SelectCustomEvent<string>;
  const toggle = (checked: boolean) =>
    ({ detail: { checked } }) as unknown as ToggleCustomEvent;

  const zones: TableZone[] = [
    {
      id: 'z1',
      name: 'Terraza',
      hours: { weekdays: [5], opensAt: '18:00', closesAt: '22:00' },
      tableCount: 2,
    },
    { id: 'z2', name: 'Primer piso', hours: null, tableCount: 1 },
  ];

  async function mount(role: ActorRole, hours: OpeningHours): Promise<void> {
    localStorage.clear();
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({
        id: 'u1',
        kind: 'ACCOUNT',
        role,
        name: 'Luz',
        email: 'luz@ejemplo.com',
      }),
    );

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OpeningHoursPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    http.expectOne(url).flush(hours);
    http.expectOne(`${environment.apiUrl}/table-zones`).flush(zones);
    fixture.detectChanges();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('enseña el horario guardado en una frase', async () => {
    await mount('OWNER', saved);

    expect(component.opensAt()).toBe('13:00');
    expect(component.closesAt()).toBe('23:30');
    expect(component.summary()).toBe(
      'Abre de martes a domingo, de 13:00 a 23:30.',
    );
  });

  it('lista las zonas con sus mesas y de quién toman el horario', async () => {
    await mount('OWNER', saved);

    expect(
      component.zones().map((zone) => component.zoneSummary(zone)),
    ).toEqual([
      '2 mesas · Abre sólo los viernes, de 18:00 a 22:00.',
      '1 mesa · Horario del restaurante',
    ]);
  });

  it('una zona nueva se crea sin horario y se abre su pantalla', async () => {
    await mount('OWNER', saved);
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    const crear = component.newZoneButtons[1].handler as (data: {
      name: string;
    }) => boolean;

    expect(crear({ name: '' })).toBe(false);
    expect(crear({ name: 'Patio' })).toBe(true);

    const request = http.expectOne(`${environment.apiUrl}/table-zones`);
    expect(request.request.body).toEqual({ name: 'Patio', hours: null });
    request.flush({ id: 'z3', name: 'Patio', hours: null, tableCount: 0 });

    expect(navigate).toHaveBeenCalledWith([
      '/admin/negocio/horario/zona',
      'z3',
    ]);
  });

  it('guarda apertura, cierre y los días que abre', async () => {
    await mount('OWNER', saved);

    component.toggleDay(1, toggle(true));
    component.toggleDay(0, toggle(false));
    component.changeClosesAt(select('23:00'));
    component.save();

    const request = http.expectOne(url);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      weekdays: [1, 2, 3, 4, 5, 6],
      opensAt: '13:00',
      closesAt: '23:00',
    });
    request.flush({
      ...saved,
      weekdays: [1, 2, 3, 4, 5, 6],
      closesAt: '23:00',
    });

    expect(component.toastMessage()).toBe('Horario guardado.');
  });

  it('no deja guardar un cierre que quedó antes de la apertura', async () => {
    await mount('OWNER', saved);

    component.changeOpensAt(select('23:30'));

    expect(component.closesAt()).toBeNull();
    expect(component.closingHours()).toEqual([]);
    component.save();
  });

  it('sin mesas manda a crearlas primero', async () => {
    await mount('OWNER', {
      weekdays: [],
      opensAt: null,
      closesAt: null,
      tableCount: 0,
    });

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Primero, tus mesas');
    expect(text).not.toContain('Guardar horario');
  });

  it('el personal lo ve pero no lo cambia', async () => {
    await mount('STAFF', saved);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Sólo el dueño puede cambiar el horario.');
    component.save();
  });
});
