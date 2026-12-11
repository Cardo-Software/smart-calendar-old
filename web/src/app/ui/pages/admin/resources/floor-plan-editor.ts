import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import type { ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import {
  ELEMENT_LABELS,
  ELEMENT_SIDE,
  MAIN_PLAN_ID,
  PLAN_SIZE,
  SHAPE_LABELS,
  TABLE_SIDE,
  addElement,
  changeSelected,
  duplicateElement,
  fitTablesToCapacity,
  footprintFor,
  isLine,
  maxSide,
  minTableSide,
  moveSelected,
  moveTo,
  placeAllTables,
  placeTable,
  planConflicts,
  planLabel,
  planMeters,
  rebaseDraft,
  removeElement,
  rotated,
  samePlan,
  seatsThatFit,
  selectedBox,
  toPayload,
  unplaceTable,
  updateSelected,
  type PlanSelection,
} from '../../../../core/domain/resources/floor-plan';
import {
  applyProposal,
  newTablesOf,
  type AssistantProposal,
} from '../../../../core/domain/resources/floor-plan-assistant';
import type {
  FloorElementKind,
  FloorPlan,
  FloorPlanTable,
  TableShape,
} from '../../../../core/domain/resources/floor-plans.models';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { FloorPlansService } from '../../../../data/resources/floor-plans.service';
import { TableZonesService } from '../../../../data/resources/table-zones.service';
import { ResourcesService } from '../../../../data/resources/resources.service';
import { TableZonesStore } from '../../../../data/resources/table-zones.store';
import { EmptyState, Skeleton } from '../../../shared/atoms';
import {
  FloorPlanCanvas,
  type CanvasTable,
  type PlanPress,
} from '../../../shared/organisms/floor-plan-canvas';
import { FloorPlanAssistant } from './floor-plan-assistant';

/** Lo más que mide una celda en pantalla; en pantallas angostas, menos. */
const MAX_CELL_PX = 44;
/** Zoom: px por celda, de lejos a cerca, y cuánto cambia cada paso. */
const ZOOM = { min: 10, max: 96, step: 1.25 } as const;
/** Cupo de la mesa que se agrega desde la paleta (sólo se le pide el nombre). */
const NEW_TABLE_CAPACITY = 4;

/**
 * Editor del plano del restaurante: un lienzo por zona, mesas que se
 * arrastran sobre la cuadrícula y lo fijo del local. Los cambios viven en un
 * borrador hasta que el dueño guarda el lienzo completo.
 */
@Component({
  selector: 'app-floor-plan-editor',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    EmptyState,
    Skeleton,
    FloorPlanCanvas,
    FloorPlanAssistant,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './floor-plan-editor.html',
  // Las teclas llegan desde la mesa o el elemento con foco dentro del lienzo.
  host: { '(keydown)': 'onKeydown($event)' },
})
export class FloorPlanEditor {
  private readonly api = inject(FloorPlansService);
  private readonly catalog = inject(CatalogStore);
  private readonly confirmation = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly zonesApi = inject(TableZonesService);
  private readonly zonesStore = inject(TableZonesStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly resourcesApi = inject(ResourcesService);
  private readonly canvas = viewChild(FloorPlanCanvas);
  private readonly canvasHost = viewChild(FloorPlanCanvas, { read: ElementRef });
  private readonly canvasBox = viewChild<ElementRef<HTMLElement>>('canvasBox');
  private readonly injector = inject(Injector);

  /** Px por celda con zoom; null = ajustado al ancho. */
  protected readonly zoomCell = signal<number | null>(null);
  /** Desplazando el plano con clic derecho. */
  protected readonly panning = signal(false);

  protected readonly plans = signal<FloorPlan[] | null>(null);
  protected readonly loadFailed = signal(false);
  protected readonly activeId = signal<string | null>(null);
  protected readonly draft = signal<FloorPlan | null>(null);
  protected readonly selection = signal<PlanSelection | null>(null);
  protected readonly maxCell = MAX_CELL_PX;
  protected readonly saving = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  /** El chat que diseña el plano con IA ocupa el panel lateral. */
  protected readonly assistantOpen = signal(false);
  /** Dando de alta las mesas nuevas de una propuesta antes de ponerla en el lienzo. */
  protected readonly applyingProposal = signal(false);
  /** Lo que hay en el lienzo, tal como lo ve el asistente. */
  protected readonly draftPayload = computed(() => {
    const draft = this.draft();
    return draft ? toPayload(draft) : null;
  });

  protected readonly shapes = Object.entries(SHAPE_LABELS) as [TableShape, string][];
  /** Lo fijo del local, con el mismo color que tiene en el plano. */
  protected readonly palette: { kind: FloorElementKind; label: string; swatch: string }[] = [
    { kind: 'DOOR', label: ELEMENT_LABELS.DOOR, swatch: 'bg-[#fffbeb] border-[#d97706]' },
    { kind: 'WINDOW', label: ELEMENT_LABELS.WINDOW, swatch: 'bg-[#e0f2fe] border-[#38bdf8]' },
    { kind: 'BAR', label: ELEMENT_LABELS.BAR, swatch: 'bg-[#6b3f1f] border-[#4a2a12]' },
    { kind: 'WALL', label: ELEMENT_LABELS.WALL, swatch: 'bg-[#475569] border-[#334155]' },
    { kind: 'KITCHEN', label: ELEMENT_LABELS.KITCHEN, swatch: 'bg-[#f8fafc] border-[#94a3b8]' },
    { kind: 'RESTROOM', label: ELEMENT_LABELS.RESTROOM, swatch: 'bg-[#ecfeff] border-[#67c6dc]' },
    { kind: 'PLANT', label: ELEMENT_LABELS.PLANT, swatch: 'bg-[#22c55e] border-[#15803d]' },
    {
      kind: 'LABEL',
      label: ELEMENT_LABELS.LABEL,
      swatch: 'bg-white border-dashed border-[#94a3b8]',
    },
  ];
  protected readonly planSize = PLAN_SIZE;

  // Nombre: una zona nueva, una mesa nueva en este plano o el del plano abierto.
  protected readonly nameMode = signal<'new-zone' | 'new-table' | 'rename'>('new-zone');
  protected readonly zoneDialogOpen = signal(false);
  protected readonly zoneName = signal('');
  protected readonly zoneBusy = signal(false);
  protected readonly zoneError = signal<ApiError | null>(null);
  protected readonly zoneErrorText = computed(() => {
    const error = this.zoneError();
    return error ? errorMessage(error) : null;
  });

  private readonly original = computed(
    () => this.plans()?.find((plan) => plan.id === this.activeId()) ?? null,
  );

  /** El lienzo sin zona sólo aparece si tiene algo o si no hay zonas. */
  protected readonly tabs = computed(() =>
    (this.plans() ?? [])
      .filter(
        (plan) =>
          plan.id !== MAIN_PLAN_ID ||
          plan.tables.length > 0 ||
          plan.elements.length > 0 ||
          (this.plans() ?? []).length === 1,
      )
      .map((plan) => ({
        id: plan.id,
        label: planLabel(plan, (this.plans() ?? []).length === 1),
        count: plan.tables.length,
      })),
  );

  protected readonly dirty = computed(() => {
    const draft = this.draft();
    const original = this.original();
    return !!draft && !!original && !samePlan(draft, original);
  });
  /** Lo encimado o fuera del lienzo: va en rojo y no deja guardar. */
  private readonly planIssues = computed(() => {
    const draft = this.draft();
    return draft
      ? planConflicts(draft)
      : { tables: new Set<string>(), elements: new Set<number>() };
  });
  protected readonly conflicts = computed(() => this.planIssues().tables);
  protected readonly elementConflicts = computed(() => this.planIssues().elements);
  protected readonly blocked = computed(
    () => this.conflicts().size > 0 || this.elementConflicts().size > 0,
  );
  protected readonly canSave = computed(() => this.dirty() && !this.blocked() && !this.saving());
  protected readonly errorText = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });

  protected readonly canvasTables = computed<CanvasTable[]>(() => {
    const draft = this.draft();
    const selection = this.selection();

    if (!draft) return [];

    return draft.tables
      .filter((table) => table.placement)
      .map((table) => {
        const selected = selection?.kind === 'table' && selection.id === table.id;
        const conflict = this.conflicts().has(table.id);

        return {
          id: table.id,
          name: table.name,
          capacity: table.capacity,
          placement: table.placement!,
          tone: conflict ? 'conflict' : selected ? 'selected' : 'idle',
          ariaLabel: `${table.name}, ${table.capacity ?? 'sin'} personas${conflict ? ', encimada o fuera del plano' : ''}`,
          interactive: true,
        };
      });
  });

  protected readonly activeLabel = computed(
    () => this.tabs().find((tab) => tab.id === this.activeId())?.label ?? '',
  );

  protected readonly placedCount = computed(
    () => this.draft()?.tables.filter((table) => table.placement).length ?? 0,
  );

  /** Nada dibujado todavía: el lienzo muestra cómo empezar. */
  protected readonly canvasEmpty = computed(() => {
    const draft = this.draft();
    return !!draft && this.placedCount() === 0 && draft.elements.length === 0;
  });

  protected readonly meters = computed(() => {
    const draft = this.draft();
    return draft ? planMeters(draft) : '';
  });

  protected readonly unplaced = computed(
    () => this.draft()?.tables.filter((table) => !table.placement) ?? [],
  );

  protected readonly selectedTable = computed(() => {
    const selection = this.selection();
    if (selection?.kind !== 'table') return null;
    const table = this.draft()?.tables.find((item) => item.id === selection.id);
    if (!table?.placement) return null;
    const draft = this.draft()!;
    // Lo menos que puede medir cada lado sin que se amontonen sus sillas, y
    // lo más sin encimarse con lo de junto.
    return {
      ...table,
      placement: table.placement,
      minW: minTableSide(table.placement, table.capacity, 'w'),
      minH: minTableSide(table.placement, table.capacity, 'h'),
      maxW: maxSide(draft, selection, 'w', TABLE_SIDE.max),
      maxH: maxSide(draft, selection, 'h', TABLE_SIDE.max),
    };
  });

  protected readonly selectedElement = computed(() => {
    const selection = this.selection();
    if (selection?.kind !== 'element') return null;
    const draft = this.draft();
    const element = draft?.elements[selection.index];
    if (!draft || !element) return null;

    // Lo más que puede crecer sin encimarse con lo de junto.
    const maxW = maxSide(draft, selection, 'w', ELEMENT_SIDE.max);
    const maxH = maxSide(draft, selection, 'h', ELEMENT_SIDE.max);
    return {
      ...element,
      index: selection.index,
      title: ELEMENT_LABELS[element.kind],
      line: isLine(element),
      maxW,
      maxH,
      maxLength: element.w === 0 ? maxH : maxW,
    };
  });

  protected readonly selectedElementIndex = computed(() => this.selectedElement()?.index ?? null);

  /** Suelta el arrastre en curso (también si el editor se cierra a medias). */
  private stopDrag: (() => void) | null = null;
  /** Los dos dedos de un pellizco: qué tan separados y su punto medio. */
  private pinch: { distance: number; middle: { x: number; y: number } } | null = null;
  /** Mesa recién creada que se coloca sola al llegar. */
  private pendingPlacement: string | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopDrag?.());
    this.load();

    // Una mesa creada, editada o dada de baja desde su ficha cambia el plano.
    let first = true;
    effect(() => {
      this.catalog.resources();
      if (first) {
        first = false;
        return;
      }
      untracked(() => this.load());
    });
  }

  /** Antes de cerrar la pestaña del navegador con cambios sin guardar. */
  @HostListener('window:beforeunload', ['$event'])
  protected warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty()) event.preventDefault();
  }

  /** Para quien quiera salir del plano: pregunta si hay cambios sin guardar. */
  confirmLeave(): Promise<boolean> {
    if (!this.dirty()) return Promise.resolve(true);

    return new Promise((resolve) =>
      this.confirmation.confirm({
        header: 'Cambios sin guardar',
        message: 'Si sales ahora se pierde lo que moviste en este plano. ¿Salir de todos modos?',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Salir sin guardar',
        rejectLabel: 'Seguir editando',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-text',
        accept: () => resolve(true),
        reject: () => resolve(false),
      }),
    );
  }

  /** La zona del lienzo abierto (null = sin zona), para dar de alta una mesa ahí. */
  activeZoneId(): string | null {
    return this.draft()?.zoneId ?? null;
  }

  /**
   * Una mesa recién creada desde la página: en cuanto llegue con la próxima
   * carga, se abre su lienzo y queda colocada en el primer hueco (sin guardar).
   */
  placeWhenLoaded(tableId: string): void {
    this.pendingPlacement = tableId;
  }

  protected load(): void {
    this.loadFailed.set(false);

    this.api.list().subscribe({
      next: (plans) => {
        // Antes de cambiar `plans`: si el dueño ya había movido algo.
        const wasDirty = this.dirty();
        const active = this.activeId();
        const before = this.plans();
        this.plans.set(plans);

        const pending = this.pendingPlacement;
        const pendingPlan = pending
          ? plans.find((plan) => plan.tables.some((table) => table.id === pending))
          : undefined;

        let target =
          plans.find((plan) => plan.id === active) ??
          plans.find((plan) => this.tabs().some((tab) => tab.id === plan.id)) ??
          plans[0];

        // La mesa nueva es de otra zona: se va a esa pestaña si no se pierde nada.
        if (pendingPlan && pendingPlan.id !== target.id && !wasDirty) {
          target = pendingPlan;
        }

        const draft = this.draft();

        // Si el dueño ya movió cosas en este lienzo, no se pierden.
        if (draft && target.id === draft.id && wasDirty) {
          this.draft.set(rebaseDraft(draft, target));
        } else {
          this.open(target);
        }
        this.fitToCapacity(before);

        if (pendingPlan) {
          this.pendingPlacement = null;
          // Con cambios sin guardar en otra zona, se queda en «Sin colocar» de la suya.
          if (pendingPlan.id === target.id) this.place(pending!);
        }
      },
      error: () => this.loadFailed.set(true),
    });
  }

  /**
   * Mesas a las que les cambiaron las personas: toman el tamaño justo para
   * sus sillas; las que se quedaron chicas, crecen. Queda por guardar.
   */
  private fitToCapacity(plans: FloorPlan[] | null): void {
    const draft = this.draft();
    if (!draft) return;

    const capacities = new Map(
      (plans ?? []).flatMap((plan) => plan.tables).map((table) => [table.id, table.capacity]),
    );
    const changed = new Set(
      draft.tables
        .filter((table) => capacities.has(table.id) && capacities.get(table.id) !== table.capacity)
        .map((table) => table.id),
    );
    const { plan, resized } = fitTablesToCapacity(draft, changed);
    if (!resized.length) return;

    this.draft.set(plan);
    this.messages.add({
      severity: 'info',
      summary: resized.length === 1 ? `${resized[0]} cambió de tamaño` : 'Mesas con otro tamaño',
      detail: `${resized.length === 1 ? 'Se ajustó' : `Se ajustaron ${resized.join(', ')}`} para que quepan sus sillas sin amontonarse. Guarda el plano para que se quede así.`,
      life: 6000,
    });
  }

  protected async selectPlan(id: string): Promise<void> {
    if (id === this.activeId() || !(await this.confirmLeave())) return;

    const plan = this.plans()?.find((item) => item.id === id);
    if (plan) this.open(plan);
  }

  private open(plan: FloorPlan): void {
    this.activeId.set(plan.id);
    this.draft.set(structuredClone(plan));
    this.zoomCell.set(null);
    this.selection.set(null);
    this.error.set(null);
  }

  // --- Arrastrar ----------------------------------------------------------

  protected onPressed(press: PlanPress): void {
    // Clic derecho sobre una mesa o un elemento: desplaza, no elige ni mueve.
    if (press.event.button === 2) {
      this.startPan(press.event);
      return;
    }

    const selection: PlanSelection =
      press.table !== undefined
        ? { kind: 'table', id: press.table }
        : { kind: 'element', index: press.element! };

    this.selection.set(selection);

    const canvas = this.canvas();
    const draft = this.draft();
    const box = draft ? selectedBox(draft, selection) : null;

    if (!canvas || !draft || !box || press.event.button !== 0) return;

    press.event.preventDefault();
    const start = canvas.toCell(press.event.clientX, press.event.clientY);
    const offset = { x: start.x - box.x, y: start.y - box.y };

    const move = (event: PointerEvent) => {
      const current = this.draft();
      const now = current && selectedBox(current, selection);
      if (!current || !now) return;

      // No pasa por encima de nada: se detiene o se desliza junto a lo que estorba.
      const at = canvas.toCell(event.clientX, event.clientY);
      const next = moveSelected(
        current,
        selection,
        Math.round(at.x - offset.x),
        Math.round(at.y - offset.y),
      );

      if (next !== current) this.draft.set(next);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      this.stopDrag = null;
    };

    this.stopDrag?.();
    this.stopDrag = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  }

  protected selectTable(id: string): void {
    this.selection.set({ kind: 'table', id });
  }

  protected selectElement(index: number): void {
    this.selection.set({ kind: 'element', index });
  }

  protected clearSelection(): void {
    this.selection.set(null);
  }

  /**
   * Flechas mueven una celda, R gira, Supr quita del plano, Esc suelta,
   * + y − acercan y alejan, 0 ajusta y Ctrl/⌘ + S guarda.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      this.save();
      return;
    }

    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable]')) return;

    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      const zoom: Record<string, () => void> = {
        '+': () => this.zoomIn(),
        '=': () => this.zoomIn(),
        '-': () => this.zoomOut(),
        '0': () => this.zoomFit(),
      };
      if (zoom[event.key]) {
        event.preventDefault();
        zoom[event.key]();
        return;
      }
    }

    const selection = this.selection();
    if (!selection) return;

    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const step = steps[event.key];

    if (step) {
      event.preventDefault();
      this.nudge(step[0], step[1]);
    } else if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      this.rotate();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.remove();
    } else if (event.key === 'Escape') {
      this.clearSelection();
    }
  }

  /** Mover una celda: con las flechas o con los botones (sin arrastrar). */
  protected nudge(dx: number, dy: number): void {
    const draft = this.draft();
    const selection = this.selection();
    const box = draft && selectedBox(draft, selection);
    if (!draft || !selection || !box) return;

    const next = moveSelected(draft, selection, box.x + dx, box.y + dy);
    if (next !== draft) this.draft.set(next);
  }

  // --- Zoom ----------------------------------------------------------------

  protected zoomIn(): void {
    this.zoomBy(ZOOM.step);
  }

  protected zoomOut(): void {
    this.zoomBy(1 / ZOOM.step);
  }

  protected zoomFit(): void {
    this.zoomCell.set(null);
  }

  /** Ctrl/⌘ + rueda (o pellizcar en el touchpad) acerca donde está el cursor. */
  protected onWheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return;

    event.preventDefault();
    const delta = Math.max(-100, Math.min(100, event.deltaY));
    this.zoomBy(Math.exp(-delta * 0.0025), { x: event.clientX, y: event.clientY });
  }

  /**
   * Con zoom, clic derecho y arrastrar desplaza el plano como si lo jalaras
   * (sobre el piso, una mesa o lo que sea).
   */
  protected startPan(event: PointerEvent): void {
    const host = this.canvasHost()?.nativeElement as HTMLElement | undefined;
    if (event.button !== 2 || this.zoomCell() === null || !host) return;

    event.preventDefault();
    this.stopDrag?.();

    let last = { x: event.clientX, y: event.clientY };
    const move = (moved: PointerEvent) => {
      host.scrollLeft -= moved.clientX - last.x;
      host.scrollTop -= moved.clientY - last.y;
      last = { x: moved.clientX, y: moved.clientY };
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      this.panning.set(false);
      this.stopDrag = null;
    };

    this.panning.set(true);
    this.stopDrag = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  }

  /** Con zoom, el clic derecho es para desplazar: sin el menú del navegador. */
  protected onContextMenu(event: MouseEvent): void {
    if (this.zoomCell() !== null) event.preventDefault();
  }

  /** Pellizcar con dos dedos (teléfono o tableta): acerca, aleja y desplaza. */
  protected onTouchMove(event: TouchEvent): void {
    if (event.touches.length !== 2) {
      this.pinch = null;
      return;
    }

    event.preventDefault();
    // El segundo dedo suelta lo que el primero venía arrastrando.
    this.stopDrag?.();

    const [a, b] = [event.touches[0], event.touches[1]];
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const middle = { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
    const before = this.pinch;
    this.pinch = { distance, middle };

    if (!before || !distance) return;

    const host = this.canvasHost()?.nativeElement as HTMLElement | undefined;
    if (host) {
      host.scrollLeft -= middle.x - before.middle.x;
      host.scrollTop -= middle.y - before.middle.y;
    }
    this.zoomBy(distance / before.distance, middle);
  }

  protected onTouchEnd(): void {
    this.pinch = null;
  }

  /**
   * Px por celda con el plano ajustado al ancho: lo mismo que mide el lienzo
   * con `fit` (todo el ancho, sin pasar de `MAX_CELL_PX`).
   */
  private fitCell(): number {
    const box = this.canvasBox()?.nativeElement;
    const cols = this.draft()?.cols ?? 1;
    return box ? Math.min(MAX_CELL_PX, box.clientWidth / cols) : MAX_CELL_PX;
  }

  /**
   * Acerca o aleja `factor` veces sin perder de vista lo que se miraba: el
   * punto bajo el cursor (o el centro) se queda donde estaba. De regreso,
   * al pasar por el tamaño ajustado al ancho se detiene ahí.
   */
  private zoomBy(factor: number, at?: { x: number; y: number }): void {
    const canvas = this.canvas();
    const host = this.canvasHost()?.nativeElement as HTMLElement | undefined;
    if (!canvas || !host) return;

    const fit = this.fitCell();
    const zoomed = this.zoomCell();
    const current = zoomed ?? fit;
    let next = Math.max(ZOOM.min, Math.min(ZOOM.max, current * factor));
    if (zoomed !== null && (current - fit) * (next - fit) <= 0) next = fit;
    if (Math.abs(next - current) < 0.01) return;

    const rect = host.getBoundingClientRect();
    const visibleBottom = Math.min(rect.bottom, window.innerHeight);
    const anchor = at ?? {
      x: rect.left + rect.width / 2,
      y: rect.top + Math.max(0, visibleBottom - rect.top) / 2,
    };
    const point = canvas.toCell(anchor.x, anchor.y);

    this.zoomCell.set(next === fit ? null : next);

    afterNextRender(
      () => {
        const moved = canvas.toScreen(point.x, point.y);
        host.scrollLeft += moved.x - anchor.x;
        host.scrollTop += moved.y - anchor.y;
      },
      { injector: this.injector },
    );
  }

  // --- Acciones -------------------------------------------------------------

  /** Todas las pendientes de esta zona, repartidas con pasillo. */
  protected placeAll(): void {
    this.draft.update((draft) => draft && placeAllTables(draft));
    this.selection.set(null);
  }

  protected place(tableId: string): void {
    this.draft.update((draft) => draft && placeTable(draft, tableId));
    this.selection.set({ kind: 'table', id: tableId });
  }

  protected add(kind: FloorElementKind): void {
    const draft = this.draft();
    if (!draft) return;

    this.draft.set(addElement(draft, kind));
    this.selection.set({ kind: 'element', index: draft.elements.length });
  }

  protected rotate(): void {
    const selection = this.selection();
    const draft = this.draft();
    if (!selection || !draft) return;
    // Girada desde la misma esquina; si ya no cabe, se recorre adentro.
    const next = changeSelected(draft, selection, (box) => {
      const turned = rotated(box);
      return {
        ...turned,
        ...moveTo({ ...box, ...turned }, box.x, box.y, draft.cols, draft.rows),
      };
    });

    if (next) this.draft.set(next);
    else this.noRoom('No cabe girada ahí');
  }

  protected remove(): void {
    const selection = this.selection();
    if (!selection) return;

    this.draft.update(
      (draft) =>
        draft &&
        (selection.kind === 'table'
          ? unplaceTable(draft, selection.id)
          : removeElement(draft, selection.index)),
    );
    this.selection.set(null);
  }

  protected duplicate(): void {
    const selection = this.selection();
    const draft = this.draft();
    if (selection?.kind !== 'element' || !draft) return;

    this.draft.set(duplicateElement(draft, selection.index));
    this.selection.set({ kind: 'element', index: draft.elements.length });
  }

  /** Con otra forma, si sus personas ya no caben, crece lo justo. */
  protected setShape(shape: TableShape): void {
    const table = this.selectedTable();
    const selection = this.selection();
    if (!table || selection?.kind !== 'table') return;

    const capacity = table.capacity ?? 0;
    const placement = table.placement;
    const fits = seatsThatFit({ ...placement, shape }) >= capacity;
    const size = fits ? {} : footprintFor(capacity, shape, placement.w >= placement.h);

    const draft = this.draft();
    if (!draft) return;
    const next = changeSelected(draft, selection, (box) => {
      const grown = { ...box, ...size };
      return { shape, ...size, ...moveTo(grown, box.x, box.y, draft.cols, draft.rows) };
    });

    if (next) this.draft.set(next);
    else this.noRoom(`No cabe ${SHAPE_LABELS[shape].toLowerCase()} ahí`);
  }

  /** Una mesa no se achica tanto que se le amontonen las sillas. */
  protected setSize(side: 'w' | 'h', value: number | null): void {
    const selection = this.selection();
    if (!selection || !value) return;

    const table = this.selectedTable();
    const element = this.selectedElement();
    const limits = selection.kind === 'table' ? TABLE_SIDE : ELEMENT_SIDE;
    const min = table ? (side === 'w' ? table.minW : table.minH) : limits.min;
    // Crece hasta donde empieza lo de junto, sin encimarse.
    const fit = table ?? element;
    const max = fit ? (side === 'w' ? fit.maxW : fit.maxH) : limits.max;
    const size = Math.max(min, Math.min(max, Math.round(value)));
    this.draft.update(
      (draft) => draft && updateSelected(draft, selection, () => ({ [side]: size })),
    );
  }

  /** Largo de una pared o ventana: el lado que no es 0. */
  protected setLength(value: number | null): void {
    const draft = this.draft();
    const box = draft && selectedBox(draft, this.selection());
    if (box) this.setSize(box.w === 0 ? 'h' : 'w', value);
  }

  /** Lo que se quiso hacer encimaría lo elegido con algo: se avisa y no se hace. */
  private noRoom(summary: string): void {
    this.messages.add({
      severity: 'warn',
      summary,
      detail: 'Se encimaría con algo de junto. Muévelo a un lugar con más espacio.',
      life: 4000,
    });
  }

  protected setLabel(label: string): void {
    const selection = this.selection();
    if (selection?.kind !== 'element') return;
    this.draft.update(
      (draft) => draft && updateSelected(draft, selection, () => ({ label: label.slice(0, 40) })),
    );
  }

  protected setPlanSize(side: 'cols' | 'rows', value: number | null): void {
    if (!value) return;
    const size = Math.max(PLAN_SIZE.min, Math.min(PLAN_SIZE.max, Math.round(value)));
    this.draft.update((draft) => draft && { ...draft, [side]: size });
  }

  protected async openZoneDialog(): Promise<void> {
    if (!(await this.confirmLeave())) return;

    this.nameMode.set('new-zone');
    this.zoneName.set('');
    this.zoneError.set(null);
    this.zoneDialogOpen.set(true);
  }

  /** Cambiar el nombre del plano abierto: no toca lo que está sin guardar. */
  protected openRename(): void {
    this.nameMode.set('rename');
    this.zoneName.set(this.draft()?.name ?? '');
    this.zoneError.set(null);
    this.zoneDialogOpen.set(true);
  }

  /**
   * "Mesa" en la paleta: sólo pide el nombre. Va en la zona de este plano y
   * con 4 personas; lo demás se cambia luego en "Editar mesa".
   */
  protected openNewTable(): void {
    this.nameMode.set('new-table');
    this.zoneName.set(this.nextTableName());
    this.zoneError.set(null);
    this.zoneDialogOpen.set(true);
  }

  /** "Mesa N" con el número que sigue a las que ya se llaman así. */
  private nextTableName(): string {
    const numbers = (this.plans() ?? [])
      .flatMap((plan) => plan.tables)
      .map((table) => /^mesa\s*(\d+)$/i.exec(table.name.trim())?.[1])
      .map(Number)
      .filter((value) => Number.isFinite(value));

    return `Mesa ${numbers.length ? Math.max(...numbers) + 1 : 1}`;
  }

  /** El principal puede quedarse sin nombre propio; una zona o una mesa, no. */
  protected readonly nameRequired = computed(
    () => this.nameMode() !== 'rename' || this.activeId() !== MAIN_PLAN_ID,
  );

  protected submitName(): void {
    const mode = this.nameMode();
    if (mode === 'new-zone') this.createZone();
    else if (mode === 'new-table') this.createTable();
    else this.renamePlan();
  }

  /** Da de alta la mesa en la zona de este plano y la coloca en cuanto llega. */
  private createTable(): void {
    const name = this.zoneName().trim();
    if (!name || this.zoneBusy()) return;

    this.zoneBusy.set(true);
    this.zoneError.set(null);

    this.resourcesApi
      .create({
        name,
        description: null,
        capacity: NEW_TABLE_CAPACITY,
        zoneId: this.activeZoneId(),
      })
      .subscribe({
        next: (created) => {
          this.zoneBusy.set(false);
          this.zoneDialogOpen.set(false);
          // Antes de recargar: el plano la coloca sola cuando le llegue.
          this.placeWhenLoaded(created.id);
          this.catalog.invalidate();
          this.zonesStore.reload();
        },
        error: (error: ApiError) => {
          this.zoneBusy.set(false);
          this.zoneError.set(error);
        },
      });
  }

  private renamePlan(): void {
    const planId = this.activeId();
    const name = this.zoneName().trim() || null;
    if (!planId || this.zoneBusy() || (!name && this.nameRequired())) return;

    this.zoneBusy.set(true);
    this.zoneError.set(null);

    this.api.rename(planId, name).subscribe({
      next: (saved) => {
        this.zoneBusy.set(false);
        this.zoneDialogOpen.set(false);
        // Sólo cambia el nombre: lo movido sin guardar se queda.
        this.plans.update(
          (plans) =>
            plans?.map((plan) => (plan.id === saved.id ? { ...plan, name: saved.name } : plan)) ??
            null,
        );
        this.draft.update((draft) => draft && { ...draft, name: saved.name });
        if (saved.zoneId) this.zonesStore.reload();
        this.messages.add({ severity: 'success', summary: 'Nombre guardado', life: 2500 });
      },
      error: (error: ApiError) => {
        this.zoneBusy.set(false);
        this.zoneError.set(error);
      },
    });
  }

  /** Crea la zona y abre su plano, vacío, listo para llenarlo. */
  private createZone(): void {
    const name = this.zoneName().trim();
    if (!name || this.zoneBusy()) return;

    this.zoneBusy.set(true);
    this.zoneError.set(null);

    this.zonesApi.create({ name, hours: null }).subscribe({
      next: (zone) => {
        this.zoneBusy.set(false);
        this.zoneDialogOpen.set(false);
        this.zonesStore.put(zone);
        // Al recargar, se abre la pestaña nueva (sin cambios que perder: ya se preguntó).
        this.activeId.set(zone.id);
        this.draft.set(null);
        this.load();
        this.messages.add({
          severity: 'success',
          summary: `Zona ${zone.name} creada`,
          detail: 'Agrega mesas con «Agregar mesa» o cambia la zona de las que ya tienes.',
          life: 4000,
        });
      },
      error: (error: ApiError) => {
        this.zoneBusy.set(false);
        this.zoneError.set(error);
      },
    });
  }

  /** Abre la ficha de la mesa (el diálogo de la lista) sin salir del plano. */
  protected editTable(id: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mesa: id },
      queryParamsHandling: 'merge',
    });
  }

  // --- Asistente ------------------------------------------------------------

  protected openAssistant(): void {
    this.selection.set(null);
    this.assistantOpen.set(true);
  }

  /**
   * Pone en el lienzo lo que propuso el asistente, sin guardar. Antes da de
   * alta (en la zona de este plano) las mesas nuevas que trae; una que ya
   * existe con ese nombre en el plano se reutiliza.
   */
  protected async applyAssistantProposal(proposal: AssistantProposal): Promise<void> {
    const start = this.draft();
    if (!start || this.applyingProposal()) return;

    const fresh = newTablesOf(proposal);
    const created = new Map<string, FloorPlanTable>();
    const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

    this.applyingProposal.set(true);
    this.error.set(null);

    try {
      for (const table of fresh) {
        const existing = start.tables.find((item) => sameName(item.name, table.name));
        if (existing) {
          created.set(table.name, existing);
          continue;
        }

        const resource = await firstValueFrom(
          this.resourcesApi.create({
            name: table.name,
            description: null,
            capacity: table.capacity,
            zoneId: start.zoneId,
          }),
        );
        created.set(table.name, {
          id: resource.id,
          name: resource.name,
          capacity: resource.capacity ?? table.capacity,
          placement: null,
        });
      }

      // Si mientras tanto se cambió de plano, la propuesta ya no es de este lienzo.
      const draft = this.draft();
      if (!draft || draft.id !== start.id) return;

      this.draft.set(applyProposal(draft, proposal, created));
      this.selection.set(null);
      this.zoomCell.set(null);
      this.messages.add({
        severity: 'info',
        summary: 'Propuesta en el plano',
        detail:
          fresh.length > 0
            ? `Se crearon ${fresh.length === 1 ? '1 mesa nueva' : `${fresh.length} mesas nuevas`}. Revisa el plano, muévelo a tu gusto y pulsa «Guardar plano».`
            : 'Revisa el plano, muévelo a tu gusto y pulsa «Guardar plano».',
        life: 6000,
      });
    } catch (error) {
      this.error.set(error as ApiError);
    } finally {
      this.applyingProposal.set(false);
      // Las mesas nuevas tienen que aparecer en la lista y en la ficha.
      if (created.size > 0) {
        this.catalog.invalidate();
        this.zonesStore.reload();
      }
    }
  }

  protected discard(): void {
    const original = this.original();
    if (original) this.open(original);
  }

  protected save(): void {
    const draft = this.draft();
    if (!draft || !this.canSave()) return;

    this.saving.set(true);
    this.error.set(null);

    this.api.save(draft.id, toPayload(draft)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.plans.update(
          (plans) => plans?.map((plan) => (plan.id === saved.id ? saved : plan)) ?? null,
        );
        this.draft.set(structuredClone(saved));
        this.selection.set(null);
        this.messages.add({ severity: 'success', summary: 'Plano guardado', life: 2500 });
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error);
      },
    });
  }
}
