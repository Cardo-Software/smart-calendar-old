import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { ActorRole } from '../../../api/auth.types';
import type { ResourceDetail } from '../../../api/resources.types';
import type { Service } from '../../../api/services.types';
import type { TableZone } from '../../../api/table-zones.types';
import { environment } from '../../../../environments/environment';
import { TableSheetComponent } from './table-sheet.component';

describe('TableSheetComponent', () => {
  let component: TableSheetComponent;
  let fixture: ComponentFixture<TableSheetComponent>;
  let http: HttpTestingController;

  const url = `${environment.apiUrl}/resources/t1`;
  const table: ResourceDetail = {
    id: 't1',
    name: 'Mesa 4',
    kind: 'TABLE',
    description: null,
    photo: null,
    capacity: 4,
    zone: null,
    schedule: [{ weekday: 2, startTime: '13:00', endTime: '23:30' }],
    serviceIds: ['s1'],
  };
  const zones: TableZone[] = [
    {
      id: 'z1',
      name: 'Terraza',
      hours: { weekdays: [5, 6], opensAt: '18:00', closesAt: '22:00' },
      tableCount: 1,
    },
    { id: 'z2', name: 'Primer piso', hours: null, tableCount: 0 },
  ];
  const catalogue: Service[] = [
    {
      id: 's1',
      name: 'Comida',
      durationMinutes: 90,
      price: null,
      resourceIds: ['t1'],
    },
    {
      id: 's2',
      name: 'Cena',
      durationMinutes: 120,
      price: null,
      resourceIds: [],
    },
  ];

  async function mount(
    role: ActorRole,
    options: { tableFails?: boolean } = {},
  ): Promise<void> {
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
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(TableSheetComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('resourceId', 't1');
    fixture.detectChanges();

    if (options.tableFails) {
      http.expectOne(url).flush(null, { status: 404, statusText: 'Not Found' });
    } else {
      http.expectOne(url).flush(table);
    }
    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);
    http.expectOne(`${environment.apiUrl}/table-zones`).flush(zones);
    http.expectOne(`${environment.apiUrl}/business/opening-hours`).flush({
      weekdays: [2],
      opensAt: '13:00',
      closesAt: '23:30',
      tableCount: 1,
    });
    fixture.detectChanges();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('si la mesa no carga enseña sólo el error: sin Guardar ni baja', async () => {
    await mount('OWNER', { tableFails: true });

    const element: HTMLElement = fixture.nativeElement;
    expect(component.loadErrorMessage()).not.toBeNull();
    expect(component.canSave()).toBe(false);
    expect(element.querySelector('form')).toBeNull();
    expect(element.querySelector('.table-sheet__archive')).toBeNull();
    expect(element.querySelector('.page-header__save')).toBeNull();
  });

  it('abre con la mesa rellena y sin nada que guardar', async () => {
    await mount('OWNER');

    expect(component.form.getRawValue()).toEqual({
      name: 'Mesa 4',
      capacity: 4,
    });
    expect(component.zoneId()).toBeNull();
    expect(component.hoursOwner()).toBe('El del restaurante');
    expect(component.hours()).toBe('Abre sólo los martes, de 13:00 a 23:30.');
    expect(component.canSave()).toBe(false);
  });

  it('en una zona con horario propio enseña el suyo, y la guarda', async () => {
    await mount('OWNER');

    component.zoneId.set('z1');
    expect(component.hoursOwner()).toBe('El de Terraza');
    expect(component.hours()).toBe('Abre viernes y sábado, de 18:00 a 22:00.');

    // Una zona sin horario sigue el del restaurante.
    component.zoneId.set('z2');
    expect(component.hoursOwner()).toBe('El del restaurante');
    expect(component.canSave()).toBe(true);

    component.save();
    const request = http.expectOne(url);
    expect(request.request.body).toEqual({
      name: 'Mesa 4',
      zoneId: 'z2',
      capacity: 4,
    });
    request.flush({ ...table, zone: { id: 'z2', name: 'Primer piso' } });
  });

  it('guarda la ficha y los servicios con un solo botón', async () => {
    await mount('OWNER');
    const saved = vi.fn();
    component.saved.subscribe(saved);

    component.form.controls.capacity.setValue(6);
    component.toggleOffered('s2');
    component.save();

    const update = http.expectOne(url);
    expect(update.request.body).toEqual({
      name: 'Mesa 4',
      zoneId: null,
      capacity: 6,
    });
    update.flush({ ...table, capacity: 6 });

    const services = http.expectOne(`${url}/services`);
    expect(services.request.body).toEqual({ serviceIds: ['s1', 's2'] });
    services.flush(['s1', 's2']);

    expect(saved).toHaveBeenCalledWith('Mesa 4');
  });

  it('si sólo cambian los servicios, no toca la ficha', async () => {
    await mount('OWNER');

    component.toggleOffered('s1');
    component.save();

    http.expectOne(`${url}/services`).flush([]);
    http.expectNone(url);
  });

  it('el personal la ve pero no la cambia', async () => {
    await mount('STAFF');

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(component.form.disabled).toBe(true);
    expect(text).not.toContain('Guardar');
    expect(text).not.toContain('Dar de baja');
  });
});
