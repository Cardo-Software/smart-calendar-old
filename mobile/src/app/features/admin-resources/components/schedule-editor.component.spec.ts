import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { InputCustomEvent } from '@ionic/angular/standalone';

import type { ScheduleEntry } from '../../../api/resources.types';
import { ScheduleEditorComponent, withBreak } from './schedule-editor.component';

describe('withBreak', () => {
  const day = [{ startTime: '09:00', endTime: '19:00' }];

  it('parte el tramo en dos alrededor del descanso', () => {
    expect(withBreak(day, '14:00', '15:00')).toEqual([
      { startTime: '09:00', endTime: '14:00' },
      { startTime: '15:00', endTime: '19:00' },
    ]);
  });

  it('al borde de la jornada, sólo la recorta', () => {
    expect(withBreak(day, '18:00', '19:00')).toEqual([
      { startTime: '09:00', endTime: '18:00' },
    ]);
  });

  it('deja en paz los tramos que no toca', () => {
    expect(
      withBreak(
        [
          { startTime: '09:00', endTime: '13:00' },
          { startTime: '16:00', endTime: '20:00' },
        ],
        '17:00',
        '18:00',
      ),
    ).toEqual([
      { startTime: '09:00', endTime: '13:00' },
      { startTime: '16:00', endTime: '17:00' },
      { startTime: '18:00', endTime: '20:00' },
    ]);
  });

  it('dice por qué no, si no tiene sentido o cae fuera del horario', () => {
    expect(withBreak(day, '15:00', '14:00')).toBe(
      'Tiene que terminar después de empezar.',
    );
    expect(withBreak(day, '20:00', '21:00')).toBe(
      'Eso no cae dentro del horario de este día.',
    );
  });
});

describe('ScheduleEditorComponent', () => {
  let component: ScheduleEditorComponent;
  let fixture: ComponentFixture<ScheduleEditorComponent>;

  /** Lunes partido para comer y martes de corrido. */
  const saved: ScheduleEntry[] = [
    { weekday: 1, startTime: '14:00', endTime: '18:00' },
    { weekday: 1, startTime: '09:00', endTime: '13:00' },
    { weekday: 2, startTime: '09:00', endTime: '18:00' },
  ];

  const day = (weekday: number) =>
    component.days().find((candidate) => candidate.weekday === weekday)!;

  const timeEvent = (value: string) =>
    ({ detail: { value } }) as unknown as InputCustomEvent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(ScheduleEditorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('entries', saved);
    fixture.detectChanges();
  });

  it('reparte el horario guardado en los siete días, de lunes a domingo', () => {
    expect(component.days().map((candidate) => candidate.label)).toEqual([
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
      'Domingo',
    ]);
    expect(day(1).entries).toEqual([
      { startTime: '09:00', endTime: '13:00' },
      { startTime: '14:00', endTime: '18:00' },
    ]);
    expect(day(3).entries).toEqual([]);
  });

  it('un día sin tramos dice que está cerrado', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text.match(/Cerrado/g)?.length).toBe(5);
  });

  it('el primer tramo de un día cerrado es una jornada', () => {
    component.addEntry(3);

    expect(day(3).entries).toEqual([{ startTime: '09:00', endTime: '18:00' }]);
  });

  it('el siguiente tramo empieza donde acaba el último', () => {
    component.addEntry(2);

    expect(day(2).entries[1]).toEqual({ startTime: '18:00', endTime: '18:00' });
  });

  it('cambia las horas y quita tramos de su día', () => {
    component.changeEnd(2, 0, timeEvent('14:00'));
    component.removeEntry(1, 0);

    expect(day(2).entries).toEqual([{ startTime: '09:00', endTime: '14:00' }]);
    expect(day(1).entries).toEqual([{ startTime: '14:00', endTime: '18:00' }]);
  });

  it('copia un día de lunes a sábado, sin tocar el domingo', () => {
    component.addEntry(0);
    component.copyToWeek(1);

    for (const weekday of [1, 2, 3, 4, 5, 6]) {
      expect(day(weekday).entries).toEqual([
        { startTime: '09:00', endTime: '13:00' },
        { startTime: '14:00', endTime: '18:00' },
      ]);
    }
    expect(day(0).entries).toEqual([{ startTime: '09:00', endTime: '18:00' }]);
  });

  it('ni el domingo ni un día cerrado ofrecen copiar', () => {
    component.addEntry(0);
    fixture.detectChanges();

    const labels = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.schedule-day__copy'),
    ).map((button) => button.getAttribute('aria-label'));

    expect(labels).toEqual([
      'Copiar el horario del Lunes de lunes a sábado',
      'Copiar el horario del Martes de lunes a sábado',
    ]);
  });

  it('"Descanso" propone la hora de comer y parte el tramo del día', () => {
    component.openBreak(2);

    expect(component.breakDraft()).toEqual({
      weekday: 2,
      start: '14:00',
      end: '15:00',
      error: null,
    });

    component.applyBreak();

    expect(day(2).entries).toEqual([
      { startTime: '09:00', endTime: '14:00' },
      { startTime: '15:00', endTime: '18:00' },
    ]);
    expect(component.breakDraft()).toBeNull();
  });

  it('un descanso que no cabe se queda abierto y dice por qué', () => {
    component.openBreak(2);
    component.changeBreakStart(timeEvent('19:00'));
    component.changeBreakEnd(timeEvent('20:00'));
    component.applyBreak();

    expect(component.breakDraft()?.error).toBe(
      'Eso no cae dentro del horario de este día.',
    );
    expect(day(2).entries).toEqual([{ startTime: '09:00', endTime: '18:00' }]);
  });

  it('el hueco entre dos tramos se lee como descanso', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Descanso de 13:00 a 14:00');
  });

  it('edita una copia: el horario recibido no se toca', () => {
    component.addEntry(1);
    component.removeEntry(2, 0);

    expect(component.entries()).toEqual(saved);
  });

  it('al guardar emite la semana completa como la espera el backend', () => {
    const emitted: ScheduleEntry[][] = [];
    component.save.subscribe((value) => emitted.push(value));

    component.addEntry(6);
    component.submit();

    expect(emitted[0]).toEqual([
      { weekday: 1, startTime: '09:00', endTime: '13:00' },
      { weekday: 1, startTime: '14:00', endTime: '18:00' },
      { weekday: 2, startTime: '09:00', endTime: '18:00' },
      { weekday: 6, startTime: '09:00', endTime: '18:00' },
    ]);
  });
});
