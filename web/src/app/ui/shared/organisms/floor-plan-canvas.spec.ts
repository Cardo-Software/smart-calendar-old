import type { TablePlacement } from '../../../core/domain/resources/floor-plans.models';
import { chairsAround } from './floor-plan-canvas';

const at = (shape: TablePlacement['shape'], w: number, h: number): TablePlacement => ({
  x: 0,
  y: 0,
  w,
  h,
  rotation: 0,
  shape,
});

describe('chairsAround', () => {
  it('una silla por persona, sólo las que caben; sin capacidad, ninguna', () => {
    expect(chairsAround(at('ROUND', 2, 2), 4, 0.3)).toHaveLength(4);
    expect(chairsAround(at('ROUND', 2, 2), 9, 0.3)).toHaveLength(5);
    expect(chairsAround(at('RECT', 6, 2), 20, 0.3)).toHaveLength(14);
    expect(chairsAround(at('ROUND', 2, 2), null, 0.3)).toEqual([]);
  });

  it('una de 4×2 sienta a 10: cuatro por lado largo y una en cada cabecera', () => {
    const chairs = chairsAround(at('RECT', 4, 2), 10, 0.3);
    const side = (test: (c: (typeof chairs)[number]) => boolean) => chairs.filter(test).length;

    expect(chairs).toHaveLength(10);
    expect(side((c) => c.y < 0.3)).toBe(4);
    expect(side((c) => c.y > 1.7)).toBe(4);
    expect(side((c) => c.x < 0.3)).toBe(1);
    expect(side((c) => c.x > 3.7)).toBe(1);
  });

  it('las sillas de un mismo lado nunca se enciman', () => {
    for (const [w, h, people] of [
      [4, 2, 10],
      [3, 2, 8],
      [6, 3, 18],
      [2, 2, 4],
    ] as const) {
      const chairs = chairsAround(at('RECT', w, h), people, 0.3);
      chairs.forEach((a, i) =>
        chairs.slice(i + 1).forEach((b) => {
          const apart =
            a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
          expect(apart).toBe(true);
        }),
      );
    }
  });

  it('redonda u ovalada: alrededor, a la misma distancia una de otra', () => {
    const chairs = chairsAround(at('ROUND', 4, 2), 8, 0.3);
    const centers = chairs.map((c) => [c.x + c.w / 2, c.y + c.h / 2]);
    const gaps = centers.map(([x, y], i) => {
      const [nx, ny] = centers[(i + 1) % centers.length];
      return Math.hypot(nx - x, ny - y);
    });

    expect(chairs).toHaveLength(8);
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(1.35);
  });

  it('cuadrada de cuatro: una por lado, todas dentro de su lugar', () => {
    const chairs = chairsAround(at('SQUARE', 2, 2), 4, 0.3);

    expect(chairs.map((c) => [c.w > c.h ? 'horizontal' : 'vertical'])).toEqual([
      ['horizontal'],
      ['horizontal'],
      ['vertical'],
      ['vertical'],
    ]);
    for (const c of chairs) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(2);
      expect(c.y + c.h).toBeLessThanOrEqual(2);
    }
  });

  it('rectangular: usa los cuatro lados, también con pocas personas', () => {
    const wide = chairsAround(at('RECT', 4, 2), 6, 0.3);
    const tall = chairsAround(at('RECT', 2, 4), 5, 0.3);
    const long = chairsAround(at('RECT', 6, 2), 4, 0.3);

    // 4×2 con 6: dos por lado largo y una en cada cabecera.
    expect(wide.filter((c) => c.y < 0.3)).toHaveLength(2);
    expect(wide.filter((c) => c.y > 1.7)).toHaveLength(2);
    expect(wide.filter((c) => c.x < 0.3)).toHaveLength(1);
    expect(wide.filter((c) => c.x > 3.7)).toHaveLength(1);
    // Parada: los largos son izquierda y derecha.
    expect(tall.filter((c) => c.x < 0.3)).toHaveLength(2);
    expect(tall.filter((c) => c.y < 0.3)).toHaveLength(1);
    // Larga con 4: una en cada lado.
    expect(long.filter((c) => c.x < 0.3 || c.x > 5.7)).toHaveLength(2);
  });
});
