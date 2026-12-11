import { formatDayTime, parseDayTime } from './day-time';

describe('parseDayTime', () => {
  it.each([
    ['00:00', 0],
    ['09:00', 540],
    ['09:30', 570],
    ['14:05', 845],
    ['23:59', 1439],
  ])('convierte %s a %i minutos', (input, expected) => {
    expect(parseDayTime(input)).toBe(expected);
  });

  it.each(['24:00', '9:00', '09:60', '0900', '09:00:00', '', 'nueve'])(
    'rechaza %p',
    (input) => {
      expect(() => parseDayTime(input)).toThrow(/Hora inválida/);
    },
  );
});

describe('formatDayTime', () => {
  it.each([
    [0, '00:00'],
    [540, '09:00'],
    [845, '14:05'],
    [1439, '23:59'],
  ])('convierte %i minutos a %s', (input, expected) => {
    expect(formatDayTime(input)).toBe(expected);
  });

  it.each([-1, 1440, 1.5, Number.NaN])('rechaza %p', (input) => {
    expect(() => formatDayTime(input)).toThrow(/fuera de rango/);
  });

  it('es inverso de parseDayTime en todo el día', () => {
    for (let minute = 0; minute < 1440; minute += 1) {
      expect(parseDayTime(formatDayTime(minute))).toBe(minute);
    }
  });
});
