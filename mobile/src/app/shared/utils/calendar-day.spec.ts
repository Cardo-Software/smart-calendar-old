import { formatDateTime, formatLongDate, formatTime } from './calendar-day';

const NBSP = String.fromCharCode(0xa0);

describe('calendar-day', () => {
  it('dice el día de la semana sin coma', () => {
    expect(formatLongDate('2026-10-30')).toBe('viernes 30 de octubre');
  });

  it('da la hora en reloj de 12 horas, sin partirla en dos líneas', () => {
    expect(formatTime('19:00')).toBe(`7:00${NBSP}p.${NBSP}m.`);
    expect(formatTime('00:30')).toBe(`12:30${NBSP}a.${NBSP}m.`);
  });

  it('junta día y hora como se dicen', () => {
    expect(formatDateTime('2026-10-30', '19:00')).toBe(
      `viernes 30 de octubre, 7:00${NBSP}p.${NBSP}m.`,
    );
  });
});
