import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import type { TableZone } from '../../../api/table-zones.types';
import { ZonePickerComponent } from './zone-picker.component';

describe('ZonePickerComponent', () => {
  let component: ZonePickerComponent;
  let fixture: ComponentFixture<ZonePickerComponent>;
  let http: HttpTestingController;

  const terraza: TableZone = {
    id: 'z1',
    name: 'Terraza',
    hours: null,
    tableCount: 2,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ZonePickerComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('zones', [terraza]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function chips(): string[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('.zone-picker__chip'),
      (chip: Element) => chip.textContent?.trim() ?? '',
    );
  }

  it('empieza sin zona y ofrece las que hay y una nueva', () => {
    expect(component.zoneId()).toBeNull();
    expect(chips()).toEqual(['Sin zona', 'Terraza', 'Nueva zona']);
  });

  it('tocar una zona la elige y «Sin zona» la quita', () => {
    component.pick('z1');
    expect(component.zoneId()).toBe('z1');

    component.pick(null);
    expect(component.zoneId()).toBeNull();
  });

  it('crea la zona sin horario, la elige y avisa para sumarla a la lista', () => {
    const created: TableZone[] = [];
    component.created.subscribe((zone) => created.push(zone));
    const crear = component.alertButtons[1].handler as (data: {
      name: string;
    }) => boolean;

    expect(crear({ name: '   ' })).toBe(false);
    expect(crear({ name: ' Primer piso ' })).toBe(true);

    const request = http.expectOne(`${environment.apiUrl}/table-zones`);
    expect(request.request.body).toEqual({ name: 'Primer piso', hours: null });
    request.flush({
      id: 'z2',
      name: 'Primer piso',
      hours: null,
      tableCount: 0,
    });

    expect(component.zoneId()).toBe('z2');
    expect(created.map((zone) => zone.name)).toEqual(['Primer piso']);
  });

  it('sin permiso no cambia nada ni ofrece crear', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    component.pick('z1');

    expect(component.zoneId()).toBeNull();
    expect(chips()).toEqual(['Sin zona', 'Terraza']);
  });
});
