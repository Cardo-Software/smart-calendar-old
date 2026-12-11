import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';

import type { ActorRole, BusinessType } from '../../api/auth.types';
import type { ResourceDetail } from '../../api/resources.types';
import type { Service } from '../../api/services.types';
import { environment } from '../../../environments/environment';
import { ResourceEditorPage } from './resource-editor.page';

describe('ResourceEditorPage', () => {
  let component: ResourceEditorPage;
  let fixture: ComponentFixture<ResourceEditorPage>;
  let http: HttpTestingController;

  const resource: ResourceDetail = {
    id: 'r1',
    name: 'Alan Cabrales',
    kind: 'STAFF',
    description: 'Degradados',
    photo: null,
    capacity: null,
    zone: null,
    schedule: [{ weekday: 1, startTime: '09:00', endTime: '14:00' }],
    serviceIds: ['s1'],
  };

  const catalogue: Service[] = [
    { id: 's1', name: 'Corte clásico', durationMinutes: 60, price: 150, resourceIds: ['r1'] },
    { id: 's2', name: 'Barba', durationMinutes: 30, price: 90, resourceIds: [] },
  ];

  const url = `${environment.apiUrl}/resources/r1`;

  /** Entra al panel de un negocio del giro `type`, sin cargar aún la ficha. */
  async function mount(role: ActorRole, type: BusinessType): Promise<void> {
    localStorage.clear();
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({ id: 'u1', kind: 'ACCOUNT', role, name: 'Luz', email: 'luz@ejemplo.com' }),
    );
    localStorage.setItem(
      'sc.business',
      JSON.stringify({
        id: 'n1',
        slug: 'negocio',
        name: 'Negocio',
        type,
        timezone: 'America/Mexico_City',
      }),
    );

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // Al retirarlo se vuelve a la lista: sin esa ruta, el router
        // rechazaría la navegación.
        provideRouter([{ path: 'admin/recursos', children: [] }]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResourceEditorPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('resourceId', 'r1');
    fixture.detectChanges();
  }

  async function create(role: ActorRole): Promise<void> {
    await mount(role, 'BARBERSHOP');

    http.expectOne(url).flush(resource);
    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);
    http.expectOne(`${url}/portfolio`).flush([]);
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  describe('el dueño', () => {
    beforeEach(() => create('OWNER'));

    it('carga ficha, horario, lo que ofrece y portafolio', () => {
      expect(component.form.getRawValue()).toEqual({
        name: 'Alan Cabrales',
        description: 'Degradados',
        capacity: null,
      });
      expect(component.schedule()).toEqual(resource.schedule);
      expect(component.catalogue()).toEqual(catalogue);
      expect(component.offeredIds()).toEqual(['s1']);
      expect(component.portfolio()).toEqual([]);
    });

    it('guarda la semana completa que le pasa el editor de horario', () => {
      const entries = [
        { weekday: 2, startTime: '10:00', endTime: '15:00' },
        { weekday: 3, startTime: '10:00', endTime: '15:00' },
      ];

      component.saveSchedule(entries);

      const request = http.expectOne(`${url}/schedule`);
      expect(request.request.body).toEqual({ entries });

      request.flush(entries);
      expect(component.schedule()).toEqual(entries);
    });

    it('marca un servicio más del catálogo y lo guarda', () => {
      expect(component.hasServiceChanges()).toBe(false);

      component.toggleOffered('s2');
      expect(component.hasServiceChanges()).toBe(true);

      component.saveServices();

      const request = http.expectOne(`${url}/services`);
      expect(request.request.body).toEqual({ serviceIds: ['s1', 's2'] });

      request.flush(['s1', 's2']);
      expect(component.hasServiceChanges()).toBe(false);
    });

    it('guarda el portafolio que le pasa su editor', () => {
      const items = [{ beforePhoto: 'data:a', afterPhoto: 'data:b' }];

      component.savePortfolio(items);

      const request = http.expectOne(`${url}/portfolio`);
      expect(request.request.body).toEqual({ items });

      request.flush([{ id: 'p1', ...items[0] }]);
      expect(component.portfolio().length).toBe(1);
    });

    it('lo retira del equipo con una baja lógica', () => {
      component.archive();

      const request = http.expectOne(url);
      expect(request.request.method).toBe('DELETE');
      request.flush(null);
    });
  });

  it('una mesa no tiene ficha: vuelve a la lista con su hoja abierta', async () => {
    await mount('OWNER', 'RESTAURANT');
    const back = vi
      .spyOn(TestBed.inject(NavController), 'navigateBack')
      .mockResolvedValue(true);

    http.expectOne(url).flush({ ...resource, kind: 'TABLE', capacity: 4 });
    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);

    expect(back).toHaveBeenCalledWith(['/admin/recursos'], {
      queryParams: { mesa: 'r1' },
      replaceUrl: true,
    });
  });

  it('el personal lo ve todo pero no puede cambiar nada', async () => {
    await create('STAFF');

    expect(component.form.disabled).toBe(true);

    component.toggleOffered('s2');
    expect(component.offeredIds()).toEqual(['s1']);
  });
});
