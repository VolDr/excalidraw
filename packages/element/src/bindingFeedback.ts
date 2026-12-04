import { getHoveredElementForBinding } from "./collision";
import { getSnapOutlineMidPoint } from "./utils";
import type { GlobalPoint } from "@excalidraw/math";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { NonDeletedSceneElementsMap, NonDeletedExcalidrawElement, Ordered } from "./types";

/** Read-only hover feedback shared by framework hosts. Original collision
 * logic owns occlusion, candidate precedence and midpoint geometry. */
export function getBindingHoverSuggestion(
  point: GlobalPoint,
  elements: readonly Ordered<NonDeletedExcalidrawElement>[],
  map: NonDeletedSceneElementsMap,
  zoom: AppState["zoom"],
  arrow: { elbowed: boolean },
  midpoint: boolean,
): AppState["suggestedBinding"] {
  const element = getHoveredElementForBinding(point, elements, map, zoom);
  return element ? { element, midPoint: midpoint ? getSnapOutlineMidPoint(point, element, map, zoom, arrow) : undefined } : null;
}
