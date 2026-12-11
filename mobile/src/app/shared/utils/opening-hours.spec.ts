import {
  HOUR_OPTIONS,
  openingHoursSummary,
  scheduleSummary,
} from './opening-hours';

describe('opening-hours', () => {
  it('ofrece cada media hora del día', () => {
    expect(HOUR_OPTIONS).toHaveLength(48);
    expect(HOUR_OPTIONS[0]).toBe('00:00');
    expect(HOUR_OPTIONS[27]).toBe('13:30');
    expect(HOUR_OPTIONS.at(-1)).toBe('23:30');
  });

  it('una semana seguida se lee como un rango, de lunes a domingo', () => {
    expect(openingHoursSummary([2, 3, 4, 5, 6, 0], '13:00', '23:30')).toBe(
      'Abre de martes a domingo, de 13:00 a 23:30.',
    );
  });

  it('días sueltos se enumeran', () => {
    expect(openingHoursSummary([5, 1, 3], '09:00', '18:00')).toBe(
      'Abre lunes, miércoles y viernes, de 09:00 a 18:00.',
    );
  });

  it('todos, uno solo o ninguno', () => {
    expect(openingHoursSummary([0, 1, 2, 3, 4, 5, 6], '13:00', '23:00')).toBe(
      'Abre todos los días, de 13:00 a 23:00.',
    );
    expect(openingHoursSummary([6], '13:00', '23:00')).toBe(
      'Abre sólo los sábados, de 13:00 a 23:00.',
    );
    expect(openingHoursSummary([], '13:00', '23:00')).toBe(
      'Cerrado todos los días.',
    );
  });

  it('lee el horario de una mesa de la primera apertura al último cierre', () => {
    expect(
      scheduleSummary([
        { weekday: 6, startTime: '13:00', endTime: '16:30' },
        { weekday: 6, startTime: '20:00', endTime: '23:30' },
      ]),
    ).toBe('Abre sólo los sábados, de 13:00 a 23:30.');
    expect(scheduleSummary([])).toBe('Todavía no tiene horario.');
  });
});
