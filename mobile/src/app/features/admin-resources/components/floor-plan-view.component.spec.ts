import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { FloorPlan } from '../../../api/floor-plans.types';
import { FloorPlanViewComponent } from './floor-plan-view.component';

const plan = (overrides: Partial<FloorPlan> = {}): FloorPlan => ({
  id: 'main',
  zoneId: null,
  name: null,
  cols: 10,
  rows: 8,
  tables: [
    {
      id: 'm1',
      name: 'Mesa 1',
      capacity: 4,
      placement: { x: 1, y: 1, w: 2, h: 2, rotation: 0, shape: 'SQUARE' },
    },
    { id: 'm2', name: 'Mesa 2', capacity: 2, placement: null },
  ],
  elements: [],
  ...overrides,
});

describe('FloorPlanViewComponent', () => {
  let fixture: ComponentFixture<FloorPlanViewComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    // El segmento desplazable de Ionic centra la pestaña elegida con
    // scrollTo, que jsdom no trae.
    Element.prototype.scrollTo ??= () => undefined;
    await TestBed.configureTestingModule({}).compileComponents();
    fixture = TestBed.createComponent(FloorPlanViewComponent);
    element = fixture.nativeElement;
  });

  it('enseña las mesas colocadas y cuenta las que faltan', () => {
    fixture.componentRef.setInput('plans', [plan()]);
    fixture.detectChanges();

    expect(element.querySelectorAll('.floor-plan__table').length).toBe(1);
    expect(element.textContent).toContain('1 mesa está');
  });

  it('sin nada dibujado dice dónde se arma', () => {
    fixture.componentRef.setInput('plans', [
      plan({
        tables: [{ id: 'm2', name: 'Mesa 2', capacity: 2, placement: null }],
      }),
    ]);
    fixture.detectChanges();

    expect(element.querySelector('app-floor-plan-canvas')).toBeNull();
    expect(element.textContent).toContain('Todavía no hay plano');
  });

  it('una pestaña por zona dibujada; tocar una mesa la abre', () => {
    const picked: string[] = [];
    fixture.componentInstance.tablePick.subscribe((id) => picked.push(id));
    fixture.componentRef.setInput('plans', [
      plan(),
      plan({ id: 'z1', zoneId: 'z1', name: 'Terraza' }),
    ]);
    fixture.detectChanges();

    expect(element.querySelectorAll('ion-segment-button').length).toBe(2);
    element
      .querySelector('.floor-plan__table')
      ?.dispatchEvent(new MouseEvent('click'));
    expect(picked).toEqual(['m1']);
  });
});
