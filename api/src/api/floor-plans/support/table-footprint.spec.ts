import { footprintFor, seatsThatFit } from './table-footprint';

// Los mismos casos que `web/.../floor-plan.spec.ts`: las dos cuentas deben
// dar igual o el asistente propondría mesas que el editor vuelve a medir.
describe('table-footprint', () => {
  it('cuenta las sillas que caben', () => {
    expect(seatsThatFit({ w: 4, h: 2, shape: 'RECT' })).toBe(10);
    expect(seatsThatFit({ w: 2, h: 2, shape: 'SQUARE' })).toBe(4);
    expect(seatsThatFit({ w: 3, h: 2, shape: 'RECT' })).toBe(8);
    expect(seatsThatFit({ w: 2, h: 2, shape: 'ROUND' })).toBe(5);
    expect(seatsThatFit({ w: 4, h: 1, shape: 'RECT' })).toBe(0);
  });

  it('da el tamaño más chico para el cupo', () => {
    expect(footprintFor(10, 'RECT')).toEqual({ w: 4, h: 2 });
    expect(footprintFor(10, 'RECT', false)).toEqual({ w: 2, h: 4 });
    expect(footprintFor(12, 'RECT')).toEqual({ w: 5, h: 2 });
    expect(footprintFor(6, 'ROUND')).toEqual({ w: 3, h: 3 });
    expect(footprintFor(5, 'SQUARE')).toEqual({ w: 3, h: 3 });
    expect(footprintFor(99, 'RECT')).toEqual({ w: 6, h: 6 });
  });
});
