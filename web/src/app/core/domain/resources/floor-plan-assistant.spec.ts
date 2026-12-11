import {
  applyProposal,
  newTablesOf,
  proposalSummary,
  type AssistantProposal,
} from './floor-plan-assistant';
import type { FloorPlan } from './floor-plans.models';

const PLAN: FloorPlan = {
  id: 'main',
  zoneId: null,
  name: null,
  cols: 20,
  rows: 14,
  tables: [
    {
      id: 'm1',
      name: 'Mesa 1',
      capacity: 4,
      placement: { x: 0, y: 0, w: 2, h: 2, rotation: 0, shape: 'SQUARE' },
    },
    { id: 'm2', name: 'Mesa 2', capacity: 2, placement: null },
  ],
  elements: [{ id: 'e1', kind: 'PLANT', label: null, x: 5, y: 5, w: 1, h: 1, rotation: 0 }],
};

const PROPOSAL: AssistantProposal = {
  cols: 24,
  rows: 16,
  tables: [
    {
      tableId: 'm2',
      name: 'Mesa 2',
      capacity: 2,
      x: 3,
      y: 3,
      w: 2,
      h: 2,
      rotation: 0,
      shape: 'ROUND',
    },
    {
      tableId: null,
      name: 'Mesa 3',
      capacity: 10,
      x: 8,
      y: 2,
      w: 2,
      h: 4,
      rotation: 90,
      shape: 'RECT',
    },
  ],
  elements: [{ kind: 'WALL', label: null, x: 0, y: 16, w: 24, h: 0, rotation: 0 }],
};

describe('applyProposal', () => {
  it('pone el tamaño, los elementos y las mesas de la propuesta', () => {
    const created = new Map([
      ['Mesa 3', { id: 'm3', name: 'Mesa 3', capacity: 10, placement: null }],
    ]);

    const plan = applyProposal(PLAN, PROPOSAL, created);

    expect(plan.cols).toBe(24);
    expect(plan.rows).toBe(16);
    expect(plan.elements).toEqual(PROPOSAL.elements);
    expect(plan.tables.map((table) => [table.id, table.placement?.x ?? null])).toEqual([
      // La que no viene en la propuesta queda sin colocar.
      ['m1', null],
      ['m2', 3],
      ['m3', 8],
    ]);
    expect(plan.tables[2].placement).toMatchObject({ w: 2, h: 4, rotation: 90, shape: 'RECT' });
  });

  it('sin la mesa nueva dada de alta, no la inventa', () => {
    const plan = applyProposal(PLAN, PROPOSAL);

    expect(plan.tables.map((table) => table.id)).toEqual(['m1', 'm2']);
  });
});

describe('proposalSummary', () => {
  it('resume mesas, nuevas, elementos y medidas', () => {
    expect(newTablesOf(PROPOSAL)).toHaveLength(1);
    expect(proposalSummary(PROPOSAL)).toBe('2 mesas (1 nueva) · 1 elemento · 12 × 8 m');
  });
});
