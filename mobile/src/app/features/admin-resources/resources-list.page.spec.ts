import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import type { ActorRole } from '../../api/auth.types';
import type { Resource } from '../../api/resources.types';
import { environment } from '../../../environments/environment';
import { ResourcesListPage } from './resources-list.page';

describe('ResourcesListPage', () => {
  let component: ResourcesListPage;
  let fixture: ComponentFixture<ResourcesListPage>;
  let http: HttpTestingController;

  const resource: Resource = {
    id: 'r1',
    name: 'Alan Cabrales',
    kind: 'STAFF',
    description: 'Degradados',
    photo: null,
    capacity: null,
    zone: null,
  };

  /** La sesión se lee del almacenamiento al construir el servicio. */
  function signInAs(role: ActorRole): void {
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({ id: 'u1', kind: 'ACCOUNT', role, name: 'Luz', email: 'luz@ejemplo.com' }),
    );
  }

  async function create(role: ActorRole): Promise<void> {
    localStorage.clear();
    signInAs(role);

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // Al crear un recurso se entra a su ficha: sin la ruta, el router
        // rechazaría la navegación.
        provideRouter([{ path: 'admin/recursos/:resourceId', children: [] }]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResourcesListPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/resources`).flush([resource]);
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  describe('el dueño', () => {
    beforeEach(() => create('OWNER'));

    it('ve la lista al entrar', () => {
      expect(component.resources()).toEqual([resource]);
      expect(component.isOwner()).toBe(true);
    });

    it('no crea un recurso sin nombre', () => {
      component.openCreate();
      component.submit();

      http.expectNone(`${environment.apiUrl}/resources`);
      expect(component.isCreating()).toBe(true);
    });

    it('manda la descripción vacía como nula', () => {
      component.openCreate();
      component.form.setValue({ name: 'Ana López', description: '', capacity: null });
      component.submit();

      const request = http.expectOne(`${environment.apiUrl}/resources`);
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({
        name: 'Ana López',
        description: null,
      });

      request.flush({ ...resource, id: 'r2', name: 'Ana López', description: null });
      expect(component.isCreating()).toBe(false);
    });

    it('abre la ficha del nuevo cuando la hoja termina de cerrarse', () => {
      const navigate = vi
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);

      component.openCreate();
      component.form.setValue({ name: 'Ana López', description: '', capacity: null });
      component.submit();
      http
        .expectOne(`${environment.apiUrl}/resources`)
        .flush({ ...resource, id: 'r2', name: 'Ana López', description: null });

      // Con la hoja todavía en pantalla no se navega: se quedaría encima.
      expect(navigate).not.toHaveBeenCalled();

      component.onCreateDismissed();

      expect(navigate).toHaveBeenCalledWith(['/admin/recursos', 'r2']);
    });

    it('una mesa se abre en una hoja encima de la lista, no en su ficha', () => {
      const navigate = vi
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);

      component.openResource({ ...resource, id: 't1', kind: 'TABLE', capacity: 4 });

      expect(component.isTableOpen()).toBe(true);
      expect(component.tableId()).toBe('t1');
      expect(navigate).not.toHaveBeenCalled();

      component.onTableDismissed();

      expect(component.tableId()).toBeNull();
    });
  });

  it('habla el idioma del giro del negocio', async () => {
    localStorage.clear();
    localStorage.setItem(
      'sc.business',
      JSON.stringify({
        id: 'b1',
        slug: 'la-trattoria',
        name: 'La Trattoria',
        type: 'RESTAURANT',
        timezone: 'America/Mexico_City',
      }),
    );
    signInAs('OWNER');

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResourcesListPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/resources`).flush([]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(component.vertical().resourceNew).toBe('Nueva mesa');
    expect(host.querySelector('ion-title')?.textContent?.trim()).toBe('Mesas');
    expect(host.querySelector('[aria-label="Nueva mesa"]')).not.toBeNull();

    // Una mesa nueva se pone en una zona en vez de llevar la ubicación escrita.
    component.openCreate();
    http.expectOne(`${environment.apiUrl}/table-zones`).flush([
      {
        id: 'z1',
        name: 'Terraza',
        hours: { weekdays: [5], opensAt: '18:00', closesAt: '22:00' },
        tableCount: 0,
      },
    ]);
    expect(component.createHint()).toContain('el horario del restaurante');

    component.zoneId.set('z1');
    expect(component.createHint()).toContain('el horario de Terraza');

    component.form.setValue({ name: 'Mesa 1', description: '', capacity: 4 });
    component.submit();

    const request = http.expectOne(`${environment.apiUrl}/resources`);
    expect(request.request.body).toEqual({
      name: 'Mesa 1',
      description: null,
      capacity: 4,
      zoneId: 'z1',
    });
  });

  it('el personal no ve el botón de alta', async () => {
    await create('STAFF');
    fixture.detectChanges();

    expect(component.isOwner()).toBe(false);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[aria-label="Nuevo recurso"]')).toBeNull();
  });
});
