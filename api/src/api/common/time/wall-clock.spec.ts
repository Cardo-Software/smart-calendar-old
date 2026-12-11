import {
  calendarDayAt,
  isValidTimeZone,
  minuteOfDayAt,
  wallClockAt,
} from './wall-clock';

describe('wallClockAt', () => {
  // 2026-03-10 02:30Z: en Ciudad de México (UTC-6) aún es el día 9 a las 20:30.
  const instant = new Date('2026-03-10T02:30:00.000Z');

  it('traduce el instante a la hora de pared del negocio codificada como UTC', () => {
    expect(wallClockAt(instant, 'America/Mexico_City').toISOString()).toBe(
      '2026-03-09T20:30:00.000Z',
    );
  });

  it('respeta el horario de verano de la zona', () => {
    // Madrid en julio es UTC+2.
    expect(
      wallClockAt(
        new Date('2026-07-01T10:00:00.000Z'),
        'Europe/Madrid',
      ).toISOString(),
    ).toBe('2026-07-01T12:00:00.000Z');
  });

  it('deja UTC intacto', () => {
    expect(wallClockAt(instant, 'UTC').toISOString()).toBe(
      instant.toISOString(),
    );
  });
});

describe('calendarDayAt / minuteOfDayAt', () => {
  const instant = new Date('2026-03-10T02:30:00.000Z');

  it('devuelve el día y el minuto que ve el negocio, no el servidor', () => {
    expect(calendarDayAt(instant, 'America/Mexico_City')).toBe('2026-03-09');
    expect(minuteOfDayAt(instant, 'America/Mexico_City')).toBe(20 * 60 + 30);
  });
});

describe('isValidTimeZone', () => {
  it.each(['America/Mexico_City', 'Europe/Madrid', 'UTC'])(
    'acepta %s',
    (zone) => {
      expect(isValidTimeZone(zone)).toBe(true);
    },
  );

  it.each(['Marte/Olympus', '', 42, null])('rechaza %p', (zone) => {
    expect(isValidTimeZone(zone)).toBe(false);
  });
});
