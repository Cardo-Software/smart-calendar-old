import { BusinessRuleException } from '../../common/exceptions';
import { toValidatedSchedule } from './schedule-rules';

describe('toValidatedSchedule', () => {
  it('convierte las horas a minutos desde medianoche', () => {
    expect(
      toValidatedSchedule([
        { weekday: 1, startTime: '09:00', endTime: '14:00' },
      ]),
    ).toEqual([{ weekday: 1, startMinute: 540, endMinute: 840 }]);
  });

  it('admite turno partido en el mismo día', () => {
    const schedule = toValidatedSchedule([
      { weekday: 2, startTime: '16:00', endTime: '20:00' },
      { weekday: 2, startTime: '09:00', endTime: '14:00' },
    ]);

    expect(schedule).toEqual([
      { weekday: 2, startMinute: 540, endMinute: 840 },
      { weekday: 2, startMinute: 960, endMinute: 1200 },
    ]);
  });

  it('ordena por día y hora de inicio', () => {
    const schedule = toValidatedSchedule([
      { weekday: 5, startTime: '10:00', endTime: '11:00' },
      { weekday: 1, startTime: '10:00', endTime: '11:00' },
    ]);

    expect(schedule.map((entry) => entry.weekday)).toEqual([1, 5]);
  });

  it('acepta una semana vacía', () => {
    expect(toValidatedSchedule([])).toEqual([]);
  });

  it('rechaza un tramo que termina antes de empezar', () => {
    expect(() =>
      toValidatedSchedule([
        { weekday: 3, startTime: '14:00', endTime: '09:00' },
      ]),
    ).toThrow(BusinessRuleException);
  });

  it('rechaza un tramo de duración cero', () => {
    expect(() =>
      toValidatedSchedule([
        { weekday: 3, startTime: '09:00', endTime: '09:00' },
      ]),
    ).toThrow(BusinessRuleException);
  });

  it('rechaza tramos solapados en el mismo día', () => {
    expect(() =>
      toValidatedSchedule([
        { weekday: 4, startTime: '09:00', endTime: '14:00' },
        { weekday: 4, startTime: '13:00', endTime: '18:00' },
      ]),
    ).toThrow(/solapan/);
  });

  it('permite tramos contiguos que sólo se tocan en el extremo', () => {
    expect(() =>
      toValidatedSchedule([
        { weekday: 4, startTime: '09:00', endTime: '14:00' },
        { weekday: 4, startTime: '14:00', endTime: '18:00' },
      ]),
    ).not.toThrow();
  });

  it('no confunde solapes entre días distintos', () => {
    expect(() =>
      toValidatedSchedule([
        { weekday: 1, startTime: '09:00', endTime: '14:00' },
        { weekday: 2, startTime: '09:00', endTime: '14:00' },
      ]),
    ).not.toThrow();
  });

  it('señala el día culpable en el error', () => {
    const error = (() => {
      try {
        toValidatedSchedule([
          { weekday: 6, startTime: '09:00', endTime: '12:00' },
          { weekday: 6, startTime: '11:00', endTime: '13:00' },
        ]);
      } catch (thrown) {
        return thrown as BusinessRuleException;
      }
      throw new Error('se esperaba una excepción');
    })();

    expect(error.parameters).toEqual({ weekday: 6 });
  });
});
