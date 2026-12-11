import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  FloorPlanCanvasComponent,
  type PlanTable,
} from './floor-plan-canvas.component';

const table = (overrides: Partial<PlanTable> = {}): PlanTable => ({
  id: 'm1',
  name: 'Mesa 1',
  capacity: 10,
  placement: { x: 1, y: 1, w: 4, h: 2, rotation: 0, shape: 'RECT' },
  tone: 'free',
  ariaLabel: 'Mesa 1, 10 personas, libre',
  interactive: true,
  ...overrides,
});

describe('FloorPlanCanvasComponent', () => {
  let fixture: ComponentFixture<FloorPlanCanvasComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(FloorPlanCanvasComponent);
    fixture.componentRef.setInput('cols', 8);
    fixture.componentRef.setInput('rows', 6);
    fixture.componentRef.setInput('tables', [
      table(),
      table({
        id: 'm2',
        name: 'Mesa 2',
        capacity: 4,
        placement: { x: 5, y: 3, w: 2, h: 2, rotation: 0, shape: 'SQUARE' },
        tone: 'busy',
        ariaLabel: 'Mesa 2, ocupada',
        interactive: false,
      }),
    ]);
    fixture.componentRef.setInput('elements', [
      { kind: 'WALL', label: null, x: 0, y: 0, w: 8, h: 0, rotation: 0 },
      { kind: 'BAR', label: null, x: 0, y: 5, w: 4, h: 1, rotation: 0 },
    ]);
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  it('dibuja cada mesa con sus sillas y lo fijo del local', () => {
    expect(element.querySelectorAll('.floor-plan__table').length).toBe(2);
    expect(element.querySelectorAll('.floor-plan__seat').length).toBe(14);
    expect(element.querySelector('.floor-plan__element--wall')).not.toBeNull();
    expect(element.textContent).toContain('Barra');
  });

  it('sólo avisa al tocar una mesa que se puede elegir', () => {
    const picked: string[] = [];
    fixture.componentInstance.tablePick.subscribe((id) => picked.push(id));
    const [free, busy] = Array.from(
      element.querySelectorAll<SVGGElement>('.floor-plan__table'),
    );

    busy.dispatchEvent(new MouseEvent('click'));
    free.dispatchEvent(new MouseEvent('click'));

    expect(picked).toEqual(['m1']);
    expect(free.getAttribute('role')).toBe('button');
    expect(busy.getAttribute('role')).toBe('img');
    expect(busy.getAttribute('tabindex')).toBeNull();
  });
});
