import { FloorElementKind } from '../../../domain/smart_calendar/entities';
import { ErrorCode, ValidationException } from '../../common/exceptions';
import type { ReplaceFloorPlanDto } from '../dto/replace-floor-plan.dto';
import { LINE_ELEMENT_KINDS } from './floor-plan-limits';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Dos rectángulos de celdas se enciman si comparten al menos una celda. */
export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

function fits(box: Box, cols: number, rows: number): boolean {
  return box.x + box.w <= cols && box.y + box.h <= rows;
}

/** Paredes y ventanas pueden ser una línea (un lado en 0); nada se queda sin largo. */
function hasValidSize(element: Box & { kind: string }): boolean {
  if (element.w > 0 && element.h > 0) return true;
  return LINE_ELEMENT_KINDS.includes(element.kind) && element.w + element.h > 0;
}

/**
 * Lo que se puede revisar sin la base: todo cabe en el lienzo, ninguna mesa
 * se repite ni se encima con otra y cada texto tiene texto. Los elementos sí
 * pueden encimarse (un texto sobre una pared, una puerta en ella). Paredes y
 * ventanas pueden ser líneas sobre la raya entre celdas (un lado en 0).
 */
export function assertFloorPlanShape(plan: ReplaceFloorPlanDto): void {
  const seen = new Set<string>();

  for (const table of plan.tables) {
    if (seen.has(table.id)) {
      throw new ValidationException(
        ErrorCode.FLOOR_PLAN_TABLE_NOT_IN_PLAN,
        'Una mesa aparece dos veces en el plano.',
        { tableId: table.id },
      );
    }
    seen.add(table.id);

    if (!fits(table, plan.cols, plan.rows)) {
      throw new ValidationException(
        ErrorCode.FLOOR_PLAN_OUT_OF_BOUNDS,
        'Una mesa se sale del plano.',
        { tableId: table.id },
      );
    }
  }

  plan.elements.forEach((element, index) => {
    if (!hasValidSize(element)) {
      throw new ValidationException(
        ErrorCode.FLOOR_PLAN_ELEMENT_SIZE,
        'Un elemento del plano no tiene tamaño.',
        { elementIndex: index },
      );
    }

    if (!fits(element, plan.cols, plan.rows)) {
      throw new ValidationException(
        ErrorCode.FLOOR_PLAN_OUT_OF_BOUNDS,
        'Un elemento se sale del plano.',
        { elementIndex: index },
      );
    }

    if (element.kind === FloorElementKind.LABEL && !element.label) {
      throw new ValidationException(
        ErrorCode.FLOOR_PLAN_LABEL_REQUIRED,
        'Un texto del plano está vacío.',
        { elementIndex: index },
      );
    }
  });

  for (let i = 0; i < plan.tables.length; i++) {
    for (let j = i + 1; j < plan.tables.length; j++) {
      if (boxesOverlap(plan.tables[i], plan.tables[j])) {
        throw new ValidationException(
          ErrorCode.FLOOR_PLAN_TABLES_OVERLAP,
          'Dos mesas están encimadas en el plano.',
          { tableIds: [plan.tables[i].id, plan.tables[j].id] },
        );
      }
    }
  }
}
