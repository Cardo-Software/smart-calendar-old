import {
  capitalize,
  formatDateTime,
  formatLongDate,
  formatTime,
  nowIn,
  today,
  toDateString,
} from './dates';

const NBSP = String.fromCharCode(0xa0);

describe('dates', () => {
  // 2026-09-18 06:30Z: 23:30 del 17 en Mazatlán (UTC-7) y 00:30 del 18 en CDMX (UTC-6).
  const AT = new Date('2026-09-18T06:30:00.000Z');

  it('nowIn devuelve el reloj de pared de la zona pedida', () => {
    const cdmx = nowIn('America/Mexico_City', AT);
    const mazatlan = nowIn('America/Mazatlan', AT);

    expect([cdmx.getHours(), cdmx.getMinutes()]).toEqual([0, 30]);
    expect([mazatlan.getHours(), mazatlan.getMinutes()]).toEqual([23, 30]);
  });

  it('today cambia de día según la zona del negocio, no la del navegador', () => {
    expect(toDateString(nowIn('America/Mexico_City', AT))).toBe('2026-09-18');
    expect(toDateString(nowIn('America/Mazatlan', AT))).toBe('2026-09-17');
  });

  it('sin zona usa la hora local del navegador', () => {
    expect(nowIn(undefined, AT)).toBe(AT);
    expect(today()).toBe(toDateString(new Date()));
  });

  it('una zona desconocida no rompe: cae a la hora local', () => {
    expect(nowIn('Marte/Olympus', AT)).toBe(AT);
  });

  it('formatLongDate dice el día de la semana sin coma', () => {
    expect(formatLongDate('2026-10-30')).toBe('viernes 30 de octubre');
  });

  it('formatTime usa el reloj de 12 horas con a. m. / p. m. sin partir la hora', () => {
    expect(formatTime('19:00')).toBe(`7:00${NBSP}p.${NBSP}m.`);
    expect(formatTime('00:30')).toBe(`12:30${NBSP}a.${NBSP}m.`);
  });

  it('formatDateTime junta las dos y capitalize abre la línea', () => {
    expect(capitalize(formatDateTime('2026-10-30', '19:00'))).toBe(
      `Viernes 30 de octubre, 7:00${NBSP}p.${NBSP}m.`,
    );
  });
});
