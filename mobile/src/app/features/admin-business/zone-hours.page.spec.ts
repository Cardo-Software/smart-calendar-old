import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  NavController,
  type ToggleCustomEvent,
} from '@ionic/angular/standalone';

import type { ActorRole } from '../../api/auth.types';
import type { TableZone } from '../../api/table-zones.types';
import { environment } from '../../../environments/environment';
import { ZoneHoursPage } from './zone-hours.page';

describe('ZoneHoursPage', () => {
  let component: ZoneHoursPage;
  let fixture: ComponentFixture<ZoneHoursPage>;
  let http: HttpTestingController;
  let navigateBack: ReturnType<typeof vi.fn>;

  const url = `${environment.apiUrl}/table-zones`;
  const terraza: TableZone = {
    id: 'z1',
    name: 'Terraza',
    hours: null,
    tableCount: 2,
  };

  const toggle = (checked: boolean) =>
    ({ detail: { checked } }) as unknown as ToggleCustomEvent;

  async function mount(
    role: ActorRole,
    zone: TableZone = terraza,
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
    navigateBack = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NavController, useValue: { navigateBack } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ZoneHoursPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('zoneId', zone.id);
    fixture.detectChanges();

    http.expectOne(url).flush([zone]);
    fixture.detectChanges();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('una zona sin horario lo tiene apagado: sigue el del restaurante', async () => {
    await mount('OWNER');

    expect(component.name()).toBe('Terraza');
    expect(component.ownHours()).toBe(false);
    expect(component.canSave()).toBe(true);
  });

  it('le da horario propio y vuelve al horario', async () => {
    await mount('OWNER');

    component.changeOwnHours(toggle(true));
    component.toggleDay(1, toggle(false));
    component.save();

    const request = http.expectOne(`${url}/z1`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      name: 'Terraza',
      hours: {
        weekdays: [0, 2, 3, 4, 5, 6],
        opensAt: '13:00',
        closesAt: '23:00',
      },
    });
    request.flush({ ...terraza, hours: request.request.body.hours });

    expect(navigateBack).toHaveBeenCalledWith('/admin/negocio/horario');
  });

  it('apagar el horario propio lo quita', async () => {
    await mount('OWNER', {
      ...terraza,
      hours: { weekdays: [5], opensAt: '18:00', closesAt: '22:00' },
    });
    expect(component.ownHours()).toBe(true);
    expect(component.summary()).toBe(
      'Abre sólo los viernes, de 18:00 a 22:00.',
    );

    component.changeOwnHours(toggle(false));
    component.save();

    const request = http.expectOne(`${url}/z1`);
    expect(request.request.body).toEqual({ name: 'Terraza', hours: null });
    request.flush(terraza);
  });

  it('borrarla avisa de que sus mesas se quedan sin zona', async () => {
    await mount('OWNER');

    expect(component.deleteMessage()).toBe(
      'Sus 2 mesas se quedan sin zona y con el horario del restaurante.',
    );

    const eliminar = component.deleteButtons[1].handler as () => void;
    eliminar();

    const request = http.expectOne(`${url}/z1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    expect(navigateBack).toHaveBeenCalled();
  });

  it('el personal la ve pero no la cambia', async () => {
    await mount('STAFF');

    expect(component.canSave()).toBe(false);
    component.save();
    http.expectNone(`${url}/z1`);
  });
});
