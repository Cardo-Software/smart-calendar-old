import type { FloorElement, TablePlacement } from '../../api/floor-plans.types';
import {
  asLine,
  chairsAround,
  elementBox,
  seatRoom,
} from './floor-plan-geometry';

const at = (
  shape: TablePlacement['shape'],
  w: number,
  h: number,
): TablePlacement => ({ x: 0, y: 0, w, h, rotation: 0, shape });

describe('floor-plan-geometry', () => {
  it('una de 4×2 sienta a 10: cuatro por lado largo y una por cabecera', () => {
    const chairs = chairsAround(at('RECT', 4, 2), 10);

    expect(chairs.length).toBe(10);
    expect(chairs.filter((c) => c.cy < 0.3).length).toBe(4);
    expect(chairs.filter((c) => c.cx < 0.3).length).toBe(1);
  });

  it('usa los cuatro lados aunque sean pocas personas', () => {
    const chairs = chairsAround(at('RECT', 4, 2), 6);

    expect(chairs.filter((c) => c.cy < 0.3).length).toBe(2);
    expect(chairs.filter((c) => c.cx < 0.3).length).toBe(1);
    expect(chairs.filter((c) => c.cx > 3.7).length).toBe(1);
  });

  it('no dibuja más sillas de las que caben ni en mesas de una celda', () => {
    expect(chairsAround(at('ROUND', 2, 2), 9).length).toBe(5);
    expect(chairsAround(at('RECT', 4, 1), 4)).toEqual([]);
    expect(chairsAround(at('ROUND', 2, 2), null)).toEqual([]);
    expect(seatRoom(at('SQUARE', 2, 2))).toEqual({
      top: 1,
      bottom: 1,
      left: 1,
      right: 1,
      around: 0,
    });
  });

  it('paredes y ventanas: una línea con su grueso, también las de antes', () => {
    const wall: FloorElement = {
      kind: 'WALL',
      label: null,
      x: 0,
      y: 5,
      w: 8,
      h: 1,
      rotation: 0,
    };

    expect(asLine(wall, 8, 6)).toEqual({ ...wall, y: 6, h: 0 });
    // Sobre el borde de abajo, la franja va hacia adentro.
    expect(elementBox(wall, 8, 6)).toEqual({ x: 0, y: 5.7, w: 8, h: 0.3 });
    const bar = { ...wall, kind: 'BAR' as const };
    expect(elementBox(bar, 8, 6)).toBe(bar);
  });
});
