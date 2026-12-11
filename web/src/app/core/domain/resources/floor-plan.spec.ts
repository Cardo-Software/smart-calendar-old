import {
  addElement,
  asLine,
  withLines,
  boxesOverlap,
  changeSelected,
  defaultFootprint,
  duplicateElement,
  firstFreeSpot,
  fitTablesToCapacity,
  footprintFor,
  maxSide,
  minTableSide,
  moveSelected,
  moveTo,
  placeAllTables,
  placeTable,
  planMeters,
  rebaseDraft,
  rotated,
  samePlan,
  seatsThatFit,
  planConflicts,
  toPayload,
  unplaceTable,
  updateSelected,
} from './floor-plan';
import type { FloorPlan } from './floor-plans.models';

function plan(): FloorPlan {
  return {
    id: 'main',
    zoneId: null,
    name: null,
    cols: 8,
    rows: 6,
    tables: [
      {
        id: 'm1',
        name: 'Mesa 1',
        capacity: 4,
        placement: { x: 0, y: 0, w: 2, h: 2, rotation: 0, shape: 'SQUARE' },
      },
      { id: 'm2', name: 'Mesa 2', capacity: 6, placement: null },
    ],
    elements: [{ kind: 'BAR', label: null, x: 0, y: 5, w: 8, h: 1, rotation: 0 }],
  };
}

describe('plano: reglas de celdas', () => {
  it('lados que se tocan no se enciman; una celda compartida sí', () => {
    expect(boxesOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 2, y: 0, w: 2, h: 2 })).toBe(false);
    expect(boxesOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 1, y: 1, w: 2, h: 2 })).toBe(true);
  });

  it('el tamaño de una mesa nueva depende de cuántos caben', () => {
    expect(defaultFootprint(2)).toEqual({ w: 2, h: 2, shape: 'ROUND' });
    expect(defaultFootprint(4)).toEqual({ w: 2, h: 2, shape: 'SQUARE' });
    expect(defaultFootprint(6)).toEqual({ w: 3, h: 2, shape: 'RECT' });
    expect(defaultFootprint(10)).toEqual({ w: 4, h: 2, shape: 'RECT' });
    expect(defaultFootprint(null)).toEqual({ w: 2, h: 2, shape: 'ROUND' });
  });

  it('cuántos caben: 4×2 sienta a 10, una de un cuadro de ancho a nadie', () => {
    expect(seatsThatFit({ w: 4, h: 2, shape: 'RECT' })).toBe(10);
    expect(seatsThatFit({ w: 2, h: 2, shape: 'SQUARE' })).toBe(4);
    expect(seatsThatFit({ w: 3, h: 2, shape: 'RECT' })).toBe(8);
    expect(seatsThatFit({ w: 2, h: 2, shape: 'ROUND' })).toBe(5);
    expect(seatsThatFit({ w: 4, h: 1, shape: 'RECT' })).toBe(0);
  });

  it('el tamaño justo para sus personas, de lado o parada', () => {
    expect(footprintFor(10, 'RECT')).toEqual({ w: 4, h: 2 });
    expect(footprintFor(10, 'RECT', false)).toEqual({ w: 2, h: 4 });
    expect(footprintFor(12, 'RECT')).toEqual({ w: 5, h: 2 });
    expect(footprintFor(6, 'ROUND')).toEqual({ w: 3, h: 3 });
    expect(footprintFor(5, 'SQUARE')).toEqual({ w: 3, h: 3 });
    expect(footprintFor(99, 'RECT')).toEqual({ w: 6, h: 6 });
  });

  it('no se achica tanto que no quepan sus sillas', () => {
    const table = { w: 4, h: 2, shape: 'RECT' as const };

    expect(minTableSide(table, 10, 'w')).toBe(4);
    expect(minTableSide(table, 10, 'h')).toBe(2);
    expect(minTableSide(table, 6, 'w')).toBe(3);
    expect(minTableSide({ ...table, h: 3 }, 10, 'w')).toBe(3);
    expect(minTableSide(table, null, 'w')).toBe(1);
  });

  it('al cambiar las personas la mesa toma su tamaño; si se quedó chica, crece', () => {
    const p = plan();
    p.tables[0] = { ...p.tables[0], capacity: 10 };
    p.tables[0].placement = { x: 6, y: 0, w: 2, h: 2, rotation: 0, shape: 'RECT' };

    const grown = fitTablesToCapacity(p);
    expect(grown.resized).toEqual(['Mesa 1']);
    // Crece sin salirse del lienzo de 8 de ancho.
    expect(grown.plan.tables[0].placement).toMatchObject({ x: 4, y: 0, w: 4, h: 2 });

    // Le bajan a 4: sólo si cambió su cupo se achica.
    const fewer = { ...grown.plan, tables: [{ ...grown.plan.tables[0], capacity: 4 }] };
    expect(fitTablesToCapacity(fewer).resized).toEqual([]);
    expect(fitTablesToCapacity(fewer, new Set(['m1'])).plan.tables[0].placement).toMatchObject({
      w: 3,
      h: 2,
    });
  });

  it('el primer hueco libre salta las mesas ya colocadas', () => {
    expect(firstFreeSpot(plan(), 3, 2)).toEqual({ x: 2, y: 0 });
    expect(firstFreeSpot(plan(), 9, 1)).toBeNull();
  });

  it('lo que se agrega no cae encima de lo que ya está', () => {
    const once = addElement(plan(), 'DOOR');
    const twice = addElement(once, 'DOOR');

    expect(once.elements[1]).toMatchObject({ x: 2, y: 0 });
    expect(twice.elements[2]).toMatchObject({ x: 4, y: 0 });
    // Con la barra abajo (fila 5), la mesa tampoco se coloca encima.
    expect(firstFreeSpot(plan(), 8, 2)).toEqual({ x: 0, y: 2 });
  });

  it('paredes y ventanas son líneas: no le quitan lugar a una mesa', () => {
    const once = addElement(plan(), 'WALL');
    const twice = addElement(once, 'WINDOW');

    // Sobre la raya de arriba, junto a la mesa; la segunda no va encima de la primera.
    expect(once.elements[1]).toMatchObject({ x: 0, y: 0, w: 6, h: 0 });
    expect(twice.elements[2]).toMatchObject({ w: 4, h: 0 });
    expect(twice.elements[2]).not.toMatchObject({ y: 0 });
    // La mesa puede quedar pegada a la pared.
    expect(firstFreeSpot(once, 3, 2)).toEqual({ x: 2, y: 0 });
    // Una línea llega hasta la raya de abajo y al girar queda parada.
    expect(moveTo(once.elements[1], 0, 99, 8, 6)).toEqual({ x: 0, y: 6 });
    expect(rotated(once.elements[1])).toEqual({ w: 0, h: 6, rotation: 90 });
  });

  it('las paredes y ventanas de antes (una celda de grueso) pasan a línea', () => {
    const old = {
      ...plan(),
      elements: [
        { kind: 'WALL' as const, label: null, x: 0, y: 5, w: 8, h: 1, rotation: 0 },
        { kind: 'WALL' as const, label: null, x: 0, y: 0, w: 8, h: 1, rotation: 0 },
        { kind: 'WINDOW' as const, label: null, x: 3, y: 1, w: 1, h: 3, rotation: 90 },
        { kind: 'BAR' as const, label: null, x: 0, y: 4, w: 6, h: 1, rotation: 0 },
      ],
    };

    expect(withLines(old).elements).toEqual([
      { kind: 'WALL', label: null, x: 0, y: 6, w: 8, h: 0, rotation: 0 },
      { kind: 'WALL', label: null, x: 0, y: 0, w: 8, h: 0, rotation: 0 },
      { kind: 'WINDOW', label: null, x: 3, y: 1, w: 0, h: 3, rotation: 90 },
      { kind: 'BAR', label: null, x: 0, y: 4, w: 6, h: 1, rotation: 0 },
    ]);
    expect(asLine(old.elements[3], 8, 6)).toBe(old.elements[3]);
  });

  it('el hueco con pasillo deja una celda libre alrededor de las demás', () => {
    expect(firstFreeSpot(plan(), 3, 2, 1)).toEqual({ x: 3, y: 1 });
  });

  it('colocar una mesa la pone en el primer hueco con pasillo y su tamaño', () => {
    const placed = placeTable(plan(), 'm2');

    expect(placed.tables[1].placement).toEqual({
      x: 3,
      y: 1,
      w: 3,
      h: 2,
      rotation: 0,
      shape: 'RECT',
    });
    expect(unplaceTable(placed, 'm2').tables[1].placement).toBeNull();
  });

  it('marca mesas encimadas y las que se salen del lienzo', () => {
    const p = placeTable(plan(), 'm2');
    const clash = updateSelected(p, { kind: 'table', id: 'm2' }, () => ({ x: 1, y: 1 }));

    expect([...planConflicts(p).tables]).toEqual([]);
    expect([...planConflicts(clash).tables].sort()).toEqual(['m1', 'm2']);
    expect([...planConflicts({ ...p, cols: 5 }).tables]).toEqual(['m2']);
    expect([...planConflicts({ ...p, cols: 6 }).elements]).toEqual([0]);
  });

  it('nada se encima con nada; las paredes se juntan y las ventanas van sobre ellas', () => {
    const base = plan();
    const kitchenOnTable: FloorPlan = {
      ...base,
      elements: [
        ...base.elements,
        { kind: 'KITCHEN', label: null, x: 1, y: 1, w: 3, h: 2, rotation: 0 },
        { kind: 'RESTROOM', label: null, x: 3, y: 0, w: 3, h: 2, rotation: 0 },
      ],
    };
    const issues = planConflicts(kitchenOnTable);
    expect([...issues.tables]).toEqual(['m1']);
    expect([...issues.elements]).toEqual([1, 2]);

    const walled: FloorPlan = {
      ...base,
      elements: [
        { kind: 'WALL', label: null, x: 0, y: 0, w: 8, h: 0, rotation: 0 },
        { kind: 'WALL', label: null, x: 0, y: 0, w: 0, h: 6, rotation: 0 },
        { kind: 'WINDOW', label: null, x: 2, y: 0, w: 3, h: 0, rotation: 0 },
        { kind: 'RESTROOM', label: null, x: 5, y: 0, w: 3, h: 2, rotation: 0 },
      ],
    };
    expect(planConflicts(walled)).toEqual({ tables: new Set(), elements: new Set() });

    // Una pared que atraviesa la mesa sí estorba.
    const across = { ...walled, elements: [{ ...walled.elements[1], x: 1 }] };
    expect([...planConflicts(across).tables]).toEqual(['m1']);
  });

  it('al mover no se encima: se detiene o se desliza junto a lo que estorba', () => {
    const base: FloorPlan = {
      ...plan(),
      elements: [
        ...plan().elements,
        { kind: 'KITCHEN', label: null, x: 4, y: 0, w: 3, h: 2, rotation: 0 },
      ],
    };
    const table = { kind: 'table', id: 'm1' } as const;
    const kitchen = { kind: 'element', index: 1 } as const;

    expect(moveSelected(base, table, 2, 0).tables[0].placement).toMatchObject({ x: 2, y: 0 });
    expect(moveSelected(base, table, 3, 0)).toBe(base);
    expect(moveSelected(base, table, 3, 1).tables[0].placement).toMatchObject({ x: 0, y: 1 });
    expect(moveSelected(base, kitchen, 1, 0)).toBe(base);

    // Lo que ya venía encimado se puede separar.
    const stacked = updateSelected(base, kitchen, () => ({ x: 1 }));
    expect(moveSelected(stacked, kitchen, 3, 0).elements[1]).toMatchObject({ x: 3 });
  });

  it('crecer o girar sólo hasta donde empieza lo de junto', () => {
    const base: FloorPlan = {
      ...plan(),
      elements: [
        ...plan().elements,
        { kind: 'KITCHEN', label: null, x: 4, y: 0, w: 3, h: 2, rotation: 0 },
      ],
    };
    const table = { kind: 'table', id: 'm1' } as const;

    expect(maxSide(base, table, 'w', 6)).toBe(4);
    expect(maxSide(base, table, 'h', 6)).toBe(5);
    expect(changeSelected(base, table, () => ({ w: 5 }))).toBeNull();
    expect(changeSelected(base, table, () => ({ w: 4 }))?.tables[0].placement?.w).toBe(4);
  });

  it('duplicar deja la copia en el hueco libre más cercano', () => {
    const base: FloorPlan = {
      ...plan(),
      elements: [{ kind: 'KITCHEN', label: null, x: 4, y: 0, w: 3, h: 2, rotation: 0 }],
    };
    const copied = duplicateElement(base, 0);

    expect(copied.elements[1]).toMatchObject({ kind: 'KITCHEN', w: 3, h: 2 });
    expect(planConflicts(copied)).toEqual({ tables: new Set(), elements: new Set() });
  });

  it('mover no deja salir del lienzo y girar intercambia ancho y alto', () => {
    expect(moveTo({ x: 0, y: 0, w: 2, h: 2 }, 10, -3, 8, 6)).toEqual({ x: 6, y: 0 });
    expect(rotated({ x: 0, y: 0, w: 3, h: 2, rotation: 270 })).toEqual({
      w: 2,
      h: 3,
      rotation: 0,
    });
  });

  it('al recargar sin perder lo movido: nombres nuevos, mesas que llegan y que se van', () => {
    const draft = updateSelected(plan(), { kind: 'table', id: 'm1' }, () => ({ x: 4 }));
    draft.cols = 10;
    const server: FloorPlan = {
      ...plan(),
      tables: [
        { ...plan().tables[0], name: 'Mesa ventana' },
        { id: 'm3', name: 'Mesa 3', capacity: 2, placement: null },
      ],
      elements: [],
    };

    const merged = rebaseDraft(draft, server);

    expect(merged.cols).toBe(10);
    expect(merged.elements).toHaveLength(1);
    expect(merged.tables.map((t) => [t.name, t.placement?.x ?? null])).toEqual([
      ['Mesa ventana', 4],
      ['Mesa 3', null],
    ]);
  });

  it('colocar todas reparte las pendientes sin encimarlas; el salón en metros', () => {
    const many: FloorPlan = {
      ...plan(),
      cols: 12,
      tables: [
        ...plan().tables,
        { id: 'm3', name: 'Mesa 3', capacity: 2, placement: null },
        { id: 'm4', name: 'Mesa 4', capacity: 4, placement: null },
      ],
    };
    const all = placeAllTables(many);

    expect(all.tables.every((t) => t.placement)).toBe(true);
    expect([...planConflicts(all).tables]).toEqual([]);
    expect(planMeters(many)).toBe('6 × 3 m');
  });

  it('lo que se guarda: sólo mesas colocadas y textos recortados', () => {
    const withLabel = addElement(plan(), 'LABEL');
    withLabel.elements[1].label = '  Entrada  ';

    expect(toPayload(withLabel)).toEqual({
      cols: 8,
      rows: 6,
      tables: [{ id: 'm1', x: 0, y: 0, w: 2, h: 2, rotation: 0, shape: 'SQUARE' }],
      elements: [
        { kind: 'BAR', label: null, x: 0, y: 5, w: 8, h: 1, rotation: 0 },
        { kind: 'LABEL', label: 'Entrada', x: 2, y: 0, w: 4, h: 1, rotation: 0 },
      ],
    });
    expect(samePlan(plan(), plan())).toBe(true);
    expect(samePlan(plan(), withLabel)).toBe(false);
  });
});
