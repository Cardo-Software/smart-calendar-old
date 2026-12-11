import { changeOf, daysBetween, occupancyOf, percentOf, presetRange } from './analytics.math';

describe('analytics.math', () => {
  it('percentOf no divide entre cero', () => {
    expect(percentOf(1, 4)).toBe(25);
    expect(percentOf(0, 0)).toBeNull();
  });

  it('changeOf compara contra el período anterior', () => {
    expect(changeOf(12, 10)).toBe(20);
    expect(changeOf(5, 10)).toBe(-50);
    expect(changeOf(3, 0)).toBeNull();
  });

  it('occupancyOf se queda en 100 aunque se reserve fuera de horario', () => {
    expect(occupancyOf(30, 120)).toBe(25);
    expect(occupancyOf(200, 120)).toBe(100);
    expect(occupancyOf(30, 0)).toBe(0);
  });

  it('presetRange termina hoy y cubre los días del preset', () => {
    const range = presetRange('30d', '2026-09-30');

    expect(range).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(daysBetween(range.from, range.to)).toBe(30);
  });

  it('presetRange cruza años sin problema', () => {
    expect(presetRange('7d', '2026-01-03').from).toBe('2025-12-28');
  });
});
