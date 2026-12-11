import {
  dayBounds,
  minuteOfDay,
  toCalendarDay,
  toInstant,
  weekdayOf,
} from './calendar-day';

describe('toInstant', () => {
  it('codifica la hora local del negocio como UTC, sin desplazarla', () => {
    const instant = toInstant('2026-09-05', 540);

    expect(instant.toISOString()).toBe('2026-09-05T09:00:00.000Z');
  });

  it('acepta medianoche y el final del día', () => {
    expect(toInstant('2026-09-05', 0).toISOString()).toBe(
      '2026-09-05T00:00:00.000Z',
    );
    expect(toInstant('2026-09-05', 1440).toISOString()).toBe(
      '2026-09-06T00:00:00.000Z',
    );
  });

  it.each(['2026-9-5', '05-09-2026', '2026/09/05', ''])(
    'rechaza el formato %p',
    (day) => {
      expect(() => toInstant(day, 0)).toThrow(/Fecha inválida/);
    },
  );

  it.each(['2026-02-30', '2026-13-01', '2025-02-29'])(
    'rechaza la fecha inexistente %s en vez de normalizarla',
    (day) => {
      expect(() => toInstant(day, 0)).toThrow(/inexistente/);
    },
  );

  it('acepta el 29 de febrero de un año bisiesto', () => {
    expect(() => toInstant('2028-02-29', 0)).not.toThrow();
  });

  it('rechaza minutos fuera de rango', () => {
    expect(() => toInstant('2026-09-05', -1)).toThrow(/fuera de rango/);
    expect(() => toInstant('2026-09-05', 1441)).toThrow(/fuera de rango/);
  });
});

describe('minuteOfDay', () => {
  it('recupera los minutos que se guardaron', () => {
    expect(minuteOfDay(toInstant('2026-09-05', 845))).toBe(845);
  });

  it('es estable en horario de verano de cualquier huso', () => {
    // Al ir todo por UTC, un cambio de hora local no mueve el valor.
    expect(minuteOfDay(new Date('2026-03-29T02:30:00.000Z'))).toBe(150);
  });
});

describe('toCalendarDay', () => {
  it('devuelve el día del instante', () => {
    expect(toCalendarDay(toInstant('2026-09-05', 1380))).toBe('2026-09-05');
  });
});

describe('weekdayOf', () => {
  it.each([
    ['2026-09-06', 0],
    ['2026-09-07', 1],
    ['2026-09-11', 5],
    ['2026-09-12', 6],
  ])('%s es el día %i de la semana', (day, expected) => {
    expect(weekdayOf(day)).toBe(expected);
  });
});

describe('dayBounds', () => {
  it('cubre el día como rango semiabierto', () => {
    const { start, endExclusive } = dayBounds('2026-09-05');

    expect(start.toISOString()).toBe('2026-09-05T00:00:00.000Z');
    expect(endExclusive.toISOString()).toBe('2026-09-06T00:00:00.000Z');
  });
});
