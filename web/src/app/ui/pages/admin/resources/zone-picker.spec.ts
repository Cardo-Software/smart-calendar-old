import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import type { TableZone } from '../../../../core/domain/resources/table-zones.models';
import { TableZonesService } from '../../../../data/resources/table-zones.service';
import { TableZonesStore } from '../../../../data/resources/table-zones.store';
import { ZonePicker } from './zone-picker';

const zone = (id: string, name: string): TableZone => ({ id, name, hours: null, tableCount: 0 });

/** Lo protegido del selector que miran estas pruebas. */
interface PickerInternals {
  query: { set(value: string): void };
  newName(): string | null;
  create(name: string): void;
}

describe('ZonePicker', () => {
  let create: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    create = vi.fn((payload: { name: string }) => of(zone('z-new', payload.name)));

    TestBed.configureTestingModule({
      providers: [
        {
          provide: TableZonesService,
          useValue: { list: () => of([zone('z-1', 'Terraza')]), create },
        },
      ],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(ZonePicker);
    fixture.detectChanges();

    return {
      picker: fixture.componentInstance,
      internals: fixture.componentInstance as unknown as PickerInternals,
    };
  }

  it('offers to create what was typed only when no zone has that name', () => {
    const { internals } = render();

    internals.query.set('  térraza ');
    expect(internals.newName()).toBeNull();

    internals.query.set('Primer piso');
    expect(internals.newName()).toBe('Primer piso');

    internals.query.set('   ');
    expect(internals.newName()).toBeNull();
  });

  it('creates the zone without hours, picks it and shares it', () => {
    const { picker, internals } = render();

    internals.create('Primer piso');

    expect(create).toHaveBeenCalledWith({ name: 'Primer piso', hours: null });
    expect(picker.zoneId()).toBe('z-new');
    expect(
      TestBed.inject(TableZonesStore)
        .zones()
        ?.map((item) => item.name),
    ).toEqual(['Primer piso', 'Terraza']);
  });

  it('starts with no zone', () => {
    const { picker } = render();

    expect(picker.zoneId()).toBeNull();
  });
});
