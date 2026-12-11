import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BusyHoursHeatmapComponent } from './busy-hours-heatmap.component';

function emptyWeek(): number[][] {
  return Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
}

describe('BusyHoursHeatmapComponent', () => {
  let component: BusyHoursHeatmapComponent;
  let fixture: ComponentFixture<BusyHoursHeatmapComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(BusyHoursHeatmapComponent);
    component = fixture.componentInstance;
  });

  it('sólo enseña de la primera a la última hora con reservas', () => {
    const week = emptyWeek();
    week[1][10] = 4;
    week[5][13] = 1;
    fixture.componentRef.setInput('heatmap', week);
    fixture.detectChanges();

    expect(component.hours()).toEqual([10, 11, 12, 13]);
  });

  it('empieza la semana en lunes y la hora más llena va en el tono más fuerte', () => {
    const week = emptyWeek();
    week[1][10] = 4;
    week[0][10] = 1;
    fixture.componentRef.setInput('heatmap', week);
    fixture.detectChanges();

    const [monday] = component.rows();
    const sunday = component.rows()[6];

    expect(monday.short).toBe('Lu');
    expect(monday.cells[0].level).toBe(4);
    expect(sunday.cells[0].level).toBe(1);
  });

  it('sin reservas deja un tramo de horas vacío', () => {
    fixture.componentRef.setInput('heatmap', emptyWeek());
    fixture.detectChanges();

    expect(component.hours()[0]).toBe(9);
    expect(component.rows()[0].cells.every((cell) => cell.level === 0)).toBe(
      true,
    );
  });
});
