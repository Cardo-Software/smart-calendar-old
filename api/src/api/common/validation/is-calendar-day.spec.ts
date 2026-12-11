import { validateSync } from 'class-validator';

import { IsCalendarDay } from './is-calendar-day.decorator';

class Probe {
  @IsCalendarDay()
  date!: unknown;
}

const failsFor = (value: unknown): boolean => {
  const probe = new Probe();
  probe.date = value;

  return validateSync(probe).length > 0;
};

describe('@IsCalendarDay', () => {
  it.each(['2026-09-07', '2028-02-29', '2026-12-31'])(
    'acepta la fecha real %s',
    (value) => {
      expect(failsFor(value)).toBe(false);
    },
  );

  it.each(['2026-02-30', '2025-02-29', '2026-13-01', '2026-00-10'])(
    'rechaza %s, que pasa el formato pero no existe',
    (value) => {
      expect(failsFor(value)).toBe(true);
    },
  );

  it.each(['2026-9-7', '07-09-2026', '', 'hoy', 20260907, null, undefined])(
    'rechaza %p',
    (value) => {
      expect(failsFor(value)).toBe(true);
    },
  );
});
