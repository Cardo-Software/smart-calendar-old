/** El lienzo del negocio: el de las mesas sin zona. */
export const MAIN_PLAN_ID = 'main';

/** Tamaño de un lienzo que el dueño todavía no guardó. */
export const DEFAULT_PLAN_COLS = 20;
export const DEFAULT_PLAN_ROWS = 14;

export const MIN_PLAN_SIZE = 4;
export const MAX_PLAN_SIZE = 60;

/** Una mesa ocupa de 1 a 6 celdas por lado (una celda ~ 50 cm). */
export const MAX_TABLE_SIDE = 6;

/** Una pared o una barra pueden cruzar el local. */
export const MAX_ELEMENT_SIDE = 40;

/**
 * Paredes y ventanas son líneas: van sobre la raya entre dos celdas, con un
 * lado en 0, y no le quitan lugar a lo que va junto a ellas.
 */
export const LINE_ELEMENT_KINDS: readonly string[] = ['WALL', 'WINDOW'];

export const MAX_PLAN_ITEMS = 200;

export const PLAN_ROTATIONS = [0, 90, 180, 270] as const;
