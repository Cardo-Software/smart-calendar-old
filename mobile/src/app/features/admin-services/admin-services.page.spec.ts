import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { ActorRole } from '../../api/auth.types';
import type { Resource } from '../../api/resources.types';
import type { Service } from '../../api/services.types';
import { environment } from '../../../environments/environment';
import { AdminServicesPage } from './admin-services.page';

describe('AdminServicesPage', () => {
  let component: AdminServicesPage;
  let fixture: ComponentFixture<AdminServicesPage>;
  let http: HttpTestingController;

  const resources: Resource[] = [
    { id: 'r1', name: 'Alan', kind: 'STAFF', description: null, photo: null, capacity: null, zone: null },
    { id: 'r2', name: 'Ana', kind: 'STAFF', description: null, photo: null, capacity: null, zone: null },
  ];

  const services: Service[] = [
    { id: 's1', name: 'Corte clásico', durationMinutes: 60, price: 150, resourceIds: ['r1', 'r2'] },
    { id: 's2', name: 'Barba', durationMinutes: 30, price: null, resourceIds: [] },
  ];

  const servicesUrl = `${environment.apiUrl}/services`;

  function flushLoad(): void {
    http.expectOne(servicesUrl).flush(services);
    http.expectOne(`${environment.apiUrl}/resources`).flush(resources);
  }

  async function create(role: ActorRole): Promise<void> {
    localStorage.clear();
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({ id: 'u1', kind: 'ACCOUNT', role, name: 'Luz', email: 'luz@ejemplo.com' }),
    );

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminServicesPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    flushLoad();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  describe('el dueño', () => {
    beforeEach(() => create('OWNER'));

    it('pinta el catálogo con quién ofrece cada servicio', () => {
      expect(component.services()).toEqual(services);
      expect(component.offeredBy(services[0])).toBe('Alan, Ana');
      expect(component.offeredBy(services[1])).toBe('');
    });

    it('crea un servicio sin precio y con quién lo ofrece', () => {
      component.openNew();
      component.form.setValue({ name: 'Tinte', durationMinutes: 90, price: null });
      component.togglePicked('r2');
      component.save();

      const request = http.expectOne(servicesUrl);
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({
        name: 'Tinte',
        durationMinutes: 90,
        price: null,
        resourceIds: ['r2'],
      });

      request.flush({ id: 's3', name: 'Tinte', durationMinutes: 90, price: null, resourceIds: ['r2'] });
      expect(component.toastMessage()).toBe('Servicio creado.');
      flushLoad();
    });

    it('edita el que se abre, con sus datos ya puestos', () => {
      component.openEdit(services[0]);
      expect(component.editorTitle()).toBe('Editar servicio');
      expect(component.isPicked('r1')).toBe(true);

      component.togglePicked('r1');
      component.save();

      const request = http.expectOne(`${servicesUrl}/s1`);
      expect(request.request.method).toBe('PATCH');
      expect(request.request.body).toEqual({
        name: 'Corte clásico',
        durationMinutes: 60,
        price: 150,
        resourceIds: ['r2'],
      });

      request.flush({ ...services[0], resourceIds: ['r2'] });
      flushLoad();
    });

    it('no guarda un servicio sin nombre', () => {
      component.openNew();
      component.save();

      http.expectNone(servicesUrl);
      expect(component.isEditorOpen()).toBe(true);
    });

    it('lo retira del catálogo', () => {
      component.archive(services[1]);

      const request = http.expectOne(`${servicesUrl}/s2`);
      expect(request.request.method).toBe('DELETE');
      request.flush(null);

      expect(component.toastMessage()).toBe('Servicio retirado del catálogo.');
      flushLoad();
    });
  });

  it('el personal ve el catálogo sin botón de alta', async () => {
    await create('STAFF');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[aria-label="Nuevo servicio"]')).toBeNull();
  });
});
