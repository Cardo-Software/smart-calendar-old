import { ComponentFixture, TestBed } from '@angular/core/testing';

import type {
  PublicFloorPlan,
  PublicFloorTable,
} from '../../../api/floor-plans.types';
import { TablePickerComponent, pickBestTable } from './table-picker.component';

const table = (overrides: Partial<PublicFloorTable>): PublicFloorTable => ({
  id: 'm1',
  name: 'Mesa 1',
  capacity: 4,
  status: 'FREE',
  placement: { x: 1, y: 1, w: 2, h: 2, rotation: 0, shape: 'SQUARE' },
  ...overrides,
});

const plan = (
  tables: PublicFloorTable[],
  unplaced: PublicFloorTable[] = [],
): PublicFloorPlan => ({
  date: '2026-11-07',
  time: '20:00',
  serviceId: 's1',
  partySize: 2,
  plans: [{ id: 'main', name: null, cols: 10, rows: 8, tables, elements: [] }],
  unplaced,
});

describe('pickBestTable', () => {
  it('la libre más chica; con empate, la primera por nombre', () => {
    const best = pickBestTable([
      table({ id: 'a', name: 'Mesa 10', capacity: 2 }),
      table({ id: 'b', name: 'Mesa 2', capacity: 2 }),
      table({ id: 'c', name: 'Mesa 1', capacity: 6 }),
      table({ id: 'd', name: 'Mesa 0', capacity: 1, status: 'UNAVAILABLE' }),
    ]);

    expect(best?.id).toBe('b');
    expect(pickBestTable([table({ status: 'TOO_SMALL' })])).toBeNull();
  });
});

describe('TablePickerComponent', () => {
  let fixture: ComponentFixture<TablePickerComponent>;
  let element: HTMLElement;
  let picked: string[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();
    fixture = TestBed.createComponent(TablePickerComponent);
    element = fixture.nativeElement;
    picked = [];
    fixture.componentInstance.picked.subscribe((id) => picked.push(id));
  });

  it('sólo deja tocar las libres y ofrece las que no están en el plano', () => {
    fixture.componentRef.setInput(
      'plan',
      plan(
        [
          table({ id: 'm1' }),
          table({
            id: 'm2',
            name: 'Mesa 2',
            status: 'UNAVAILABLE',
            placement: { x: 5, y: 1, w: 2, h: 2, rotation: 0, shape: 'SQUARE' },
          }),
        ],
        [table({ id: 'm3', name: 'Mesa 3', placement: null })],
      ),
    );
    fixture.detectChanges();

    const tables = element.querySelectorAll('.floor-plan__table');
    tables[1].dispatchEvent(new MouseEvent('click'));
    tables[0].dispatchEvent(new MouseEvent('click'));
    element.querySelector<HTMLButtonElement>('.table-picker__option')?.click();

    expect(picked).toEqual(['m1', 'm3']);
  });

  it('sin ninguna libre pide otra hora', () => {
    fixture.componentRef.setInput(
      'plan',
      plan([table({ status: 'UNAVAILABLE' })]),
    );
    fixture.detectChanges();

    expect(element.querySelector('app-floor-plan-canvas')).toBeNull();
    expect(element.textContent).toContain('elige otra hora');
  });
});
