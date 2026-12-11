import { BooleanTinyintTransformer } from './boolean-tinyint.transformer';
import { DecimalNumberTransformer } from './decimal-number.transformer';
import { UtcDateTimeTransformer } from './utc-datetime.transformer';

describe('BooleanTinyintTransformer', () => {
  it('convierte 0/1 a boolean y viceversa', () => {
    expect(BooleanTinyintTransformer.from(1)).toBe(true);
    expect(BooleanTinyintTransformer.from(0)).toBe(false);
    expect(BooleanTinyintTransformer.to(true)).toBe(1);
    expect(BooleanTinyintTransformer.to(false)).toBe(0);
  });
});

describe('DecimalNumberTransformer', () => {
  it('lee el string del driver como número y escribe con dos decimales', () => {
    expect(DecimalNumberTransformer.from('150.50')).toBe(150.5);
    expect(DecimalNumberTransformer.from(null)).toBeNull();
    expect(DecimalNumberTransformer.to(99)).toBe('99.00');
    expect(DecimalNumberTransformer.to(null)).toBeNull();
  });
});

describe('UtcDateTimeTransformer', () => {
  it('interpreta un DATETIME sin zona como UTC', () => {
    expect(UtcDateTimeTransformer.from('2026-09-05 09:00:00')).toEqual(
      new Date('2026-09-05T09:00:00.000Z'),
    );
  });

  it('respeta un Date ya construido', () => {
    const date = new Date('2026-09-05T09:00:00.000Z');
    expect(UtcDateTimeTransformer.from(date)).toBe(date);
  });
});
