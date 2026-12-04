import {
  CaptureUpdateAction, getTopLayerFrameAtPoint, insertElementsWithFrameOrder,
  isEligibleFrameChildType, isFrameLikeElement, hitElementItself,
  isArrowElement, isElbowArrow, LinearElementEditor,
  bindOrUnbindBindingElement, editCoreLinearGraph,
} from "@excalidraw/element";
import { pointFrom, type GlobalPoint } from "@excalidraw/math";
import { DocumentActionTransaction } from "@excalidraw/excalidraw/headless";
import type { FrameHitTestScene } from "@excalidraw/element";
import type { ExcalidrawElement } from "@excalidraw/element/types";
import type { AppState, NullableGridSize } from "@excalidraw/excalidraw/types";
import type { Point, SceneFile } from "./scene";

/** Unlike selection hit-testing, a locked or unsupported object can occlude
 * a frame. Use original element geometry without filtering such objects. */
export function frameAtNativePoint(core: FrameHitTestScene & {
  getNonDeletedElements(): readonly ExcalidrawElement[];
}, at: Point, state: AppState,
  exclude: AppState["selectedElementIds"] = {}, currentFrameId?: string | null) {
  return getTopLayerFrameAtPoint(core, at, () =>
    core.getNonDeletedElements().findLast(el => !exclude[el.id] && hitElementItself({
      point: pointFrom<GlobalPoint>(at.x, at.y), element: el,
      threshold: 8 / state.zoom.value, elementsMap: core.getNonDeletedElementsMap(),
    })), { excludeElementIds: exclude, currentFrameId });
}

type CreationOptions = {
  start: Point;
  end?: Point;
  bindingEnabled?: boolean;
  angleLocked?: boolean;
  altKey?: boolean;
  gridSize?: NullableGridSize;
};

/** New shapes and arrows share the original Scene insertion path. Binding
 * edits are staged separately so an ineligible imported target cannot lose
 * a valid newly drawn shape. Both stages are one host history transaction. */
export function insertNativeCreatedElement(source: SceneFile, element: ExcalidrawElement,
  state: AppState, opts: CreationOptions): SceneFile {
  if (element.isDeleted || element.locked || source.elements.some(el => el.id === element.id)) return source;
  const tx = new DocumentActionTransaction(source.elements, state);
  let inserted: SceneFile;
  try {
    const core = tx.scene;
    const frame = isEligibleFrameChildType(element.type) && !isFrameLikeElement(element)
      ? frameAtNativePoint(core, opts.start, state) : null;
    const item = { ...structuredClone(element), frameId: frame?.id ?? null } as ExcalidrawElement;
    insertElementsWithFrameOrder(core, [item]);
    const elements = tx.adopt("finalize", {
      elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    inserted = { ...source, elements: [...elements] };
  } catch { return source; } finally { tx.destroy(); }
  if (!isArrowElement(element) || !opts.bindingEnabled || !opts.end) return inserted;

  const bindings = new DocumentActionTransaction(inserted.elements, state);
  try {
    const core = bindings.scene;
    const arrow = core.getNonDeletedElement(element.id);
    if (!isArrowElement(arrow)) return inserted;
    const bindingState = { ...state, isBindingEnabled: true, newElement: arrow };
    if (isElbowArrow(arrow)) {
      for (const [end, pointer] of [["start", opts.start], ["end", opts.end]] as const) {
        if (!editCoreLinearGraph(core, arrow.id, { kind: "elbow-endpoint", end, pointer,
          bindingEnabled: true, midpoint: state.isMidpointSnappingEnabled && !state.gridModeEnabled && !opts.angleLocked }, bindingState)) {
          // A failed isolated binding stage must never leak partial changes.
          return inserted;
        }
      }
    } else {
      const editor = new LinearElementEditor(arrow, core.getNonDeletedElementsMap());
      const common = { newArrow: true, altKey: opts.altKey, angleLocked: opts.angleLocked, gridSize: opts.gridSize };
      bindOrUnbindBindingElement(arrow, new Map([[0, { point: arrow.points[0], isDragging: false }]]),
        opts.start.x, opts.start.y, core, { ...bindingState, selectedLinearElement: editor },
        { ...common, initialBinding: true });
      const editing = { ...editor, initialState: { ...editor.initialState,
        origin: pointFrom<GlobalPoint>(opts.start.x, opts.start.y),
        arrowStartIsInside: arrow.startBinding?.mode === "inside",
        arrowOtherEndpointInitialBinding: arrow.startBinding } };
      const last = arrow.points.length - 1;
      bindOrUnbindBindingElement(arrow, new Map([[last, { point: arrow.points[last], isDragging: true }]]),
        opts.end.x, opts.end.y, core, { ...bindingState, selectedLinearElement: editing }, common);
    }
    const elements = bindings.adopt("finalize", {
      elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    return elements === inserted.elements ? inserted : { ...inserted, elements: [...elements] };
  } catch { return inserted; } finally { bindings.destroy(); }
}
