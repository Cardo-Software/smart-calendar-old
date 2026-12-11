import type { ReplaceFloorPlanDto } from '../dto/replace-floor-plan.dto';
import { assertFloorPlanShape, boxesOverlap } from './floor-plan-rules';

/** El código del error que lanza la revisión, o null si el plano pasa. */
function codeFor(plan: ReplaceFloorPlanDto): string | null {
  try {
    assertFloorPlanShape(plan);
    return null;
  } catch (error) {
    return (error as { code: string }).code;
  }
}

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

function plan(
  overrides: Partial<ReplaceFloorPlanDto> = {},
): ReplaceFloorPlanDto {
  return {
    cols: 10,
    rows: 8,
    tables: [
      { id: A, x: 0, y: 0, w: 2, h: 2, rotation: 0, shape: 'SQUARE' },
      { id: B, x: 2, y: 0, w: 2, h: 1, rotation: 90, shape: 'RECT' },
    ],
    elements: [
      { kind: 'BAR', label: null, x: 0, y: 7, w: 10, h: 1, rotation: 0 },
    ],
    ...overrides,
  };
}

describe('boxesOverlap', () => {
  it('lados que se tocan no se enciman', () => {
    expect(
      boxesOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 2, y: 0, w: 2, h: 2 }),
    ).toBe(false);
    expect(
      boxesOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 0, y: 2, w: 2, h: 2 }),
    ).toBe(false);
  });

  it('una celda compartida ya es encimarse', () => {
    expect(
      boxesOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 1, y: 1, w: 2, h: 2 }),
    ).toBe(true);
    expect(
      boxesOverlap({ x: 0, y: 0, w: 4, h: 4 }, { x: 1, y: 1, w: 1, h: 1 }),
    ).toBe(true);
  });
});

describe('assertFloorPlanShape', () => {
  it('acepta un plano que cabe, con mesas lado a lado', () => {
    expect(codeFor(plan())).toBeNull();
  });

  it('una mesa que llega justo al borde cabe; una celda más no', () => {
    const edge = {
      id: A,
      x: 8,
      y: 6,
      w: 2,
      h: 2,
      rotation: 0,
      shape: 'ROUND' as const,
    };

    expect(codeFor(plan({ tables: [edge] }))).toBeNull();
    expect(codeFor(plan({ tables: [{ ...edge, x: 9 }] }))).toBe(
      'FLOOR_PLAN_OUT_OF_BOUNDS',
    );
  });

  it('un elemento que se sale también se rechaza', () => {
    expect(
      codeFor(
        plan({
          elements: [
            { kind: 'WALL', label: null, x: 0, y: 0, w: 11, h: 1, rotation: 0 },
          ],
        }),
      ),
    ).toBe('FLOOR_PLAN_OUT_OF_BOUNDS');
  });

  it('no deja dos mesas encimadas', () => {
    const [first, second] = plan().tables;

    expect(codeFor(plan({ tables: [first, { ...second, x: 1 }] }))).toBe(
      'FLOOR_PLAN_TABLES_OVERLAP',
    );
  });

  it('una mesa no puede venir dos veces', () => {
    const [first] = plan().tables;

    expect(codeFor(plan({ tables: [first, { ...first, x: 5 }] }))).toBe(
      'FLOOR_PLAN_TABLE_NOT_IN_PLAN',
    );
  });

  it('los elementos sí pueden encimarse con mesas y entre ellos', () => {
    expect(
      codeFor(
        plan({
          elements: [
            { kind: 'WALL', label: null, x: 0, y: 0, w: 10, h: 1, rotation: 0 },
            { kind: 'DOOR', label: null, x: 4, y: 0, w: 2, h: 1, rotation: 0 },
            {
              kind: 'LABEL',
              label: 'Entrada',
              x: 0,
              y: 0,
              w: 3,
              h: 1,
              rotation: 0,
            },
          ],
        }),
      ),
    ).toBeNull();
  });

  it('paredes y ventanas pueden ser una línea, hasta en el borde de abajo', () => {
    expect(
      codeFor(
        plan({
          elements: [
            { kind: 'WALL', label: null, x: 0, y: 8, w: 10, h: 0, rotation: 0 },
            {
              kind: 'WINDOW',
              label: null,
              x: 10,
              y: 2,
              w: 0,
              h: 4,
              rotation: 90,
            },
          ],
        }),
      ),
    ).toBeNull();
  });

  it('lo demás no puede ser línea, y nada se queda sin largo', () => {
    expect(
      codeFor(
        plan({
          elements: [
            { kind: 'BAR', label: null, x: 0, y: 3, w: 6, h: 0, rotation: 0 },
          ],
        }),
      ),
    ).toBe('FLOOR_PLAN_ELEMENT_SIZE');
    expect(
      codeFor(
        plan({
          elements: [
            { kind: 'WALL', label: null, x: 0, y: 3, w: 0, h: 0, rotation: 0 },
          ],
        }),
      ),
    ).toBe('FLOOR_PLAN_ELEMENT_SIZE');
  });

  it('una línea en la raya de abajo cabe; una más abajo no', () => {
    const wall = {
      kind: 'WALL' as const,
      label: null,
      x: 0,
      y: 8,
      w: 10,
      h: 0,
      rotation: 0,
    };

    expect(codeFor(plan({ elements: [wall] }))).toBeNull();
    expect(codeFor(plan({ elements: [{ ...wall, y: 9 }] }))).toBe(
      'FLOOR_PLAN_OUT_OF_BOUNDS',
    );
  });

  it('un texto sin texto no se guarda', () => {
    expect(
      codeFor(
        plan({
          elements: [
            { kind: 'LABEL', label: null, x: 0, y: 0, w: 3, h: 1, rotation: 0 },
          ],
        }),
      ),
    ).toBe('FLOOR_PLAN_LABEL_REQUIRED');
  });
});
