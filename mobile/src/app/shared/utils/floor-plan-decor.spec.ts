import { elementDecor, rectPath, tableSettings } from './floor-plan-decor';

describe('floor-plan-decor', () => {
  it('una cocina a escala trae estufa, quemadores y tarja; una chica, nada', () => {
    const big = elementDecor('KITCHEN', { x: 0, y: 0, w: 4, h: 3 });

    expect(big.parts.map((part) => part.part)).toEqual([
      'steel',
      'stove',
      'burner',
      'burner-cap',
      'basin',
      'drain',
      'faucet',
    ]);
    expect(elementDecor('KITCHEN', { x: 0, y: 0, w: 2, h: 1 }).parts).toEqual(
      [],
    );
  });

  it('lo que está parado se dibuja a lo largo y se gira', () => {
    expect(elementDecor('DOOR', { x: 3, y: 1, w: 1, h: 2 }).frame).toBe(
      'translate(4 1) rotate(90)',
    );
    expect(elementDecor('LABEL', { x: 0, y: 0, w: 4, h: 1 }).parts).toEqual([]);
  });

  it('la mesa puesta: un plato, dos cubiertos y un vaso por lugar', () => {
    const settings = tableSettings([
      { x: 1, y: 1, dx: 0, dy: 1 },
      { x: 2, y: 1, dx: 0, dy: 1 },
    ]);

    expect(settings.plates.match(/M/g)?.length).toBe(2);
    expect(settings.cutlery.match(/M/g)?.length).toBe(4);
    expect(rectPath(0, 0, 2, 1)).toBe('M0 0h2v1h-2Z');
  });
});
