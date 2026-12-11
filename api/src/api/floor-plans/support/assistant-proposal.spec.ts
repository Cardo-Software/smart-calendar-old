import {
  resolveProposal,
  toProposalInput,
  type AssistantCanvas,
  type ProposalInput,
} from './assistant-proposal';

const MESA_1 = '11111111-1111-4111-8111-111111111111';
const MESA_2 = '22222222-2222-4222-8222-222222222222';

const CANVAS: AssistantCanvas = {
  tables: [
    { ref: 'T1', id: MESA_1, name: 'Mesa 1', capacity: 4 },
    { ref: 'T2', id: MESA_2, name: 'Mesa 2', capacity: 2 },
  ],
  otherTableNames: ['Terraza 1'],
};

function input(change: Partial<ProposalInput> = {}): ProposalInput {
  return {
    message: 'Listo',
    cols: 20,
    rows: 14,
    existing_tables: [],
    new_tables: [],
    elements: [],
    ...change,
  };
}

describe('resolveProposal', () => {
  it('mide las mesas por su cupo y da ids a las existentes', () => {
    const { proposal, errors } = resolveProposal(
      input({
        existing_tables: [
          { ref: 'T1', shape: 'SQUARE', orientation: 'horizontal', x: 1, y: 1 },
        ],
        new_tables: [
          {
            name: 'Mesa 3',
            capacity: 10,
            shape: 'RECT',
            orientation: 'vertical',
            x: 5,
            y: 1,
          },
        ],
        elements: [
          { kind: 'WALL', label: '', x: 0, y: 14, w: 20, h: 0 },
          { kind: 'BAR', label: 'Barra', x: 10, y: 1, w: 1, h: 6 },
        ],
      }),
      CANVAS,
    );

    expect(errors).toEqual([]);
    expect(proposal!.tables).toEqual([
      expect.objectContaining({ tableId: MESA_1, w: 2, h: 2, rotation: 0 }),
      expect.objectContaining({
        tableId: null,
        name: 'Mesa 3',
        capacity: 10,
        w: 2,
        h: 4,
        rotation: 90,
      }),
    ]);
    expect(proposal!.elements).toEqual([
      { kind: 'WALL', label: null, x: 0, y: 14, w: 20, h: 0, rotation: 0 },
      { kind: 'BAR', label: 'Barra', x: 10, y: 1, w: 1, h: 6, rotation: 90 },
    ]);
  });

  it('avisa de mesas encimadas, fuera del lienzo o sobre la barra', () => {
    const { errors } = resolveProposal(
      input({
        existing_tables: [
          { ref: 'T1', shape: 'SQUARE', orientation: 'horizontal', x: 1, y: 1 },
          { ref: 'T2', shape: 'ROUND', orientation: 'horizontal', x: 2, y: 2 },
        ],
        new_tables: [
          {
            name: 'Mesa 3',
            capacity: 4,
            shape: 'SQUARE',
            orientation: 'horizontal',
            x: 19,
            y: 0,
          },
          {
            name: 'Mesa 4',
            capacity: 4,
            shape: 'SQUARE',
            orientation: 'horizontal',
            x: 10,
            y: 10,
          },
        ],
        elements: [{ kind: 'BAR', label: '', x: 9, y: 10, w: 6, h: 1 }],
      }),
      CANVAS,
    );

    expect(errors).toHaveLength(3);
    expect(errors.join('\n')).toMatch(/Mesa 1 .*se encima con Mesa 2/);
    expect(errors.join('\n')).toMatch(/Mesa 3 .*se sale del lienzo/);
    expect(errors.join('\n')).toMatch(/Mesa 4 .*choca con BAR/);
  });

  it('deja una mesa pegada a una pared, pero no atravesada', () => {
    const wall = { kind: 'WALL' as const, label: '', x: 5, y: 0, w: 0, h: 14 };
    const at = (x: number) =>
      resolveProposal(
        input({
          existing_tables: [
            { ref: 'T1', shape: 'SQUARE', orientation: 'horizontal', x, y: 1 },
          ],
          elements: [wall],
        }),
        CANVAS,
      ).errors;

    expect(at(3)).toEqual([]);
    expect(at(5)).toEqual([]);
    expect(at(4)).toEqual([expect.stringMatching(/choca con WALL/)]);
  });

  it('rechaza refs que no existen, repetidas y nombres que ya se usan', () => {
    const spot = {
      shape: 'ROUND' as const,
      orientation: 'horizontal' as const,
    };
    const { proposal, errors } = resolveProposal(
      input({
        existing_tables: [
          { ref: 'T9', ...spot, x: 0, y: 0 },
          { ref: 'T1', ...spot, x: 0, y: 0 },
          { ref: 'T1', ...spot, x: 4, y: 0 },
        ],
        new_tables: [
          { name: 'mesa 2', capacity: 2, ...spot, x: 8, y: 0 },
          { name: 'Terraza 1', capacity: 2, ...spot, x: 8, y: 4 },
        ],
      }),
      CANVAS,
    );

    expect(errors).toHaveLength(4);
    expect(proposal!.tables.map((table) => table.name)).toEqual(['Mesa 1']);
  });

  it('pide líneas en paredes y ventanas, y texto en los LABEL', () => {
    const { errors } = resolveProposal(
      input({
        elements: [
          { kind: 'WALL', label: '', x: 0, y: 0, w: 4, h: 1 },
          { kind: 'DOOR', label: '', x: 0, y: 13, w: 2, h: 0 },
          { kind: 'LABEL', label: '  ', x: 1, y: 1, w: 4, h: 1 },
          { kind: 'WINDOW', label: '', x: 0, y: 0, w: 41, h: 0 },
        ],
      }),
      CANVAS,
    );

    expect(errors).toHaveLength(4);
  });

  it('no acepta un lienzo de otro tamaño', () => {
    const { proposal, errors } = resolveProposal(input({ cols: 80 }), CANVAS);

    expect(proposal).toBeNull();
    expect(errors).toHaveLength(1);
  });
});

describe('toProposalInput', () => {
  it('reconoce por id o por nombre las mesas que ya existen', () => {
    const table = {
      capacity: 4,
      x: 1,
      y: 1,
      w: 2,
      h: 2,
      rotation: 0,
      shape: 'SQUARE' as const,
    };

    const back = toProposalInput(
      {
        cols: 20,
        rows: 14,
        tables: [
          { ...table, tableId: MESA_1, name: 'Mesa 1' },
          // Se creó al aplicar la propuesta: ya existe con ese nombre.
          { ...table, tableId: null, name: 'Mesa 2', x: 5 },
          { ...table, tableId: null, name: 'Mesa 3', x: 9, w: 2, h: 4 },
        ],
        elements: [{ kind: 'PLANT', label: null, x: 0, y: 0, w: 1, h: 1 }],
      },
      'Te propongo esto',
      CANVAS,
    );

    expect(back.message).toBe('Te propongo esto');
    expect(back.existing_tables.map((spot) => spot.ref)).toEqual(['T1', 'T2']);
    expect(back.new_tables).toEqual([
      expect.objectContaining({ name: 'Mesa 3', orientation: 'vertical' }),
    ]);
    expect(back.elements[0].label).toBe('');
  });
});
