import { BusinessRuleException } from '../../common/exceptions';
import {
  assertClientCanBook,
  assertClientCanCancel,
  cancellationWindowStart,
} from './client-booking-policy';

describe('client booking policy', () => {
  it('permite reservar con 0 y 1 reservas activas', () => {
    expect(() => assertClientCanBook(0)).not.toThrow();
    expect(() => assertClientCanBook(1)).not.toThrow();
  });

  it('con 2 reservas activas no admite una tercera', () => {
    expect(() => assertClientCanBook(2)).toThrow(BusinessRuleException);
    expect(() => assertClientCanBook(2)).toThrow(
      /Ya tienes 2 reservas activas/,
    );
  });

  it('permite cancelar si no canceló nada esta semana', () => {
    expect(() => assertClientCanCancel(0)).not.toThrow();
  });

  it('con una cancelación en la semana no admite otra', () => {
    expect(() => assertClientCanCancel(1)).toThrow(BusinessRuleException);
    expect(() => assertClientCanCancel(1)).toThrow(/esta semana/);
  });

  it('la ventana de cancelaciones son los 7 días anteriores', () => {
    const now = new Date('2026-09-17T12:00:00.000Z');

    expect(cancellationWindowStart(now).toISOString()).toBe(
      '2026-09-10T12:00:00.000Z',
    );
  });
});
