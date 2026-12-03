import {
  getReferenceSnapPoints, getVisibleGaps, getSnapLinesAtPointer,
  isSnappingEnabled, snapDraggedElements, snapResizingElements,
  type SnapHost, type SnapLine,
} from "@excalidraw/excalidraw/headless";
import { isNonDeletedElement } from "@excalidraw/element";
import type { ElementsMap, NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { Point, SceneFile } from "./scene";
import type { CoreHandle } from "./transforms";

const empty = () => ({ snapOffset: { x: 0, y: 0 }, snapLines: [] as SnapLine[] });

/** One immutable reference scene per gesture; never touch React's static cache. */
export class NativeSnapSession {
  private readonly elements: NonDeletedExcalidrawElement[];
  private readonly map: ElementsMap;
  private readonly selected: NonDeletedExcalidrawElement[];
  private points: ReturnType<typeof getReferenceSnapPoints> | null = null;
  private gaps: ReturnType<typeof getVisibleGaps> | null = null;

  constructor(source: SceneFile, ids: readonly string[]) {
    this.elements = source.elements.filter(isNonDeletedElement);
    this.map = new Map(this.elements.map(el => [el.id, el])) as ElementsMap;
    const set = new Set(ids);
    this.selected = this.elements.filter(el => set.has(el.id));
  }
  private host(state: AppState): SnapHost {
    return {
      state: {
        ...state,
        selectedElementsAreBeingDragged: true,
        selectedElementIds: Object.fromEntries(this.selected.map(el => [el.id, true])),
      },
      props: {},
      snapCache: {
        getReferenceSnapPoints: () => this.points ??= getReferenceSnapPoints(this.elements, this.selected, state, this.map),
        getVisibleGaps: () => this.gaps ??= getVisibleGaps(this.elements, this.selected, state, this.map),
      },
    };
  }
  move(state: AppState, event: PointerEvent, offset: Point) {
    const host = this.host(state);
    if (!this.selected.length || !isSnappingEnabled({ app: host, event, selectedElements: this.selected })) return empty();
    // Endpoint binding has its own snapping; don't compete with that solver.
    if (this.selected.some(el => el.type === "arrow" || el.type === "frame" || el.type === "magicframe")) return empty();
    return snapDraggedElements(this.elements, { ...offset }, host, event, this.map);
  }
  resize(state: AppState, event: PointerEvent, offset: Point, handle: CoreHandle, latest?: SceneFile) {
    if (handle === "rotate" || event.shiftKey || event.altKey || !this.selected.length ||
        this.selected.some(el => el.angle !== 0 || el.type === "arrow" || el.type === "line")) return empty();
    const ids = new Set(this.selected.map(el => el.id));
    const current = latest ? latest.elements.filter(isNonDeletedElement).filter(el => ids.has(el.id)) : this.selected;
    return snapResizingElements(current, this.selected, this.host(state), event, offset, handle);
  }
  pointer(state: AppState, event: PointerEvent, point: Point) {
    return getSnapLinesAtPointer(this.elements, this.host(state), point, event, this.map);
  }
}
