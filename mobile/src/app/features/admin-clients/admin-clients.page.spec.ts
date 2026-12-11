import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import type { Client } from '../../api/clients.types';
import { environment } from '../../../environments/environment';
import { AdminClientsPage } from './admin-clients.page';

describe('AdminClientsPage', () => {
  let component: AdminClientsPage;
  let fixture: ComponentFixture<AdminClientsPage>;
  let http: HttpTestingController;

  const client: Client = {
    id: 'c1',
    name: 'Rosa Medina',
    phone: '+526692763493',
    email: null,
    hasAccess: true,
  };

  function expectClientsRequest() {
    return http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/clients`,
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

    fixture = TestBed.createComponent(AdminClientsPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  it('pide la lista entera al entrar', () => {
    const request = expectClientsRequest();
    expect(request.request.params.has('search')).toBe(false);

    request.flush([client]);
    expect(component.clients()).toEqual([client]);
  });

  it('busca con lo que se escribe', () => {
    expectClientsRequest().flush([client]);

    component.onSearch({
      detail: { value: 'rosa' },
    } as unknown as Parameters<AdminClientsPage['onSearch']>[0]);

    const request = expectClientsRequest();
    expect(request.request.params.get('search')).toBe('rosa');
    request.flush([]);

    expect(component.clients()).toEqual([]);
  });

  it('marca a quien no tiene cuenta para entrar a la app', () => {
    expectClientsRequest().flush([
      client,
      { ...client, id: 'c2', name: 'Luis Pérez', hasAccess: false },
    ]);
    fixture.detectChanges();

    const badges = (fixture.nativeElement as HTMLElement).querySelectorAll(
      '.client-list__badge',
    );
    expect(badges.length).toBe(1);
  });

  it('es de sólo lectura: no hay alta de clientes', () => {
    expectClientsRequest().flush([client]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[aria-label="Nuevo cliente"]')).toBeNull();
  });

  it('abre la ficha del cliente', () => {
    expectClientsRequest().flush([client]);
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    component.openClient('c1');

    expect(navigate).toHaveBeenCalledWith(['/admin/clientes', 'c1']);
  });
});
