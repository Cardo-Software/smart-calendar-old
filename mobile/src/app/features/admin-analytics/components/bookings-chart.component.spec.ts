import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { SeriesPoint } from '../../../api/analytics.types';
import { BookingsChartComponent } from './bookings-chart.component';

const point = (
  start: string,
  completed: number,
  cancelled = 0,
): SeriesPoint => ({
  start,
  upcoming: 0,
  completed,
  noShow: 0,
  cancelled,
});

describe('BookingsChartComponent', () => {
  let component: BookingsChartComponent;
  let fixture: ComponentFixture<BookingsChartComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(BookingsChartComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('granularity', 'DAY');
    fixture.componentRef.setInput('series', [
      point('2026-09-07', 2, 2),
      point('2026-09-08', 1),
      point('2026-09-09', 0),
    ]);
    fixture.detectChanges();
  });

  it('la barra más alta llena el alto y las demás van en proporción', () => {
    const bars = component.bars();

    expect(bars.map((bar) => bar.height)).toEqual([100, 25, 0]);
    expect(
      bars[0].segments.find((segment) => segment.key === 'cancelled')?.percent,
    ).toBe(50);
  });

  it('cada barra se lee entera por el lector de pantalla', () => {
    expect(component.bars()[0].summary).toContain(
      '4 reservas, 2 atendidas, 2 canceladas',
    );
  });

  it('pinta una barra por punto', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('.bookings-chart__bar')).toHaveLength(3);
  });
});
