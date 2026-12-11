import { parseDurationToSeconds } from './duration';

describe('parseDurationToSeconds', () => {
  it.each([
    ['30', 30],
    ['45s', 45],
    ['15m', 900],
    ['12h', 43200],
    ['7d', 604800],
    ['  15m  ', 900],
  ])('convierte %s a %i segundos', (input, expected) => {
    expect(parseDurationToSeconds(input, 'JWT_ACCESS_TTL')).toBe(expected);
  });

  it.each(['', '15 m', '15min', 'quince', '-5m', '1.5h', '15M'])(
    'rechaza %p e identifica la variable culpable',
    (input) => {
      expect(() => parseDurationToSeconds(input, 'JWT_ACCESS_TTL')).toThrow(
        /JWT_ACCESS_TTL/,
      );
    },
  );
});
