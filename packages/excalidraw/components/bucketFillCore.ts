import { applyDarkModeFilter, BUCKET_FILL_BACKGROUND_PICKS, COLOR_PALETTE, DEFAULT_ELEMENT_BACKGROUND_COLOR_INDEX, getSizeFromPoints, isTransparent, THEME } from "@excalidraw/common";
import { pointFrom, type GlobalPoint, type LocalPoint } from "@excalidraw/math";
import { computeBucketFillPolygon, isBucketFillCompatible, isFrameLikeElement, isRestylableFill, newLinearElement, ShapeCache, type Scene } from "@excalidraw/element";
import type { NonDeletedExcalidrawElement, Theme } from "@excalidraw/element/types";
import type { AppState } from "../types";

type ScenePoint = { x: number; y: number };
export type BucketFillOutcome = "changed" | "unchanged" | "tooComplex" | "noRegion";

export const getBucketFillBackgroundColor = (backgroundColor: string, theme?: Theme) =>
  isTransparent(backgroundColor) ? COLOR_PALETTE.green[DEFAULT_ELEMENT_BACKGROUND_COLOR_INDEX] : applyDarkModeFilter(backgroundColor, theme === THEME.DARK);

const BUCKET_FILL_KEYBOARD_COLOR_PICKS = BUCKET_FILL_BACKGROUND_PICKS.filter(color => color !== COLOR_PALETTE.white);
export function cycleBucketFillColor(current: string) {
  const index = BUCKET_FILL_KEYBOARD_COLOR_PICKS.indexOf(getBucketFillBackgroundColor(current));
  return BUCKET_FILL_KEYBOARD_COLOR_PICKS[(index + 1) % BUCKET_FILL_KEYBOARD_COLOR_PICKS.length];
}

function restyleBucketFill(scene: Scene, state: Pick<AppState, "currentItemBackgroundColor" | "currentItemFillStyle" | "currentItemOpacity">, element: NonDeletedExcalidrawElement): BucketFillOutcome {
  const backgroundColor = getBucketFillBackgroundColor(state.currentItemBackgroundColor);
  if (element.locked || (element.backgroundColor === backgroundColor && element.fillStyle === state.currentItemFillStyle && element.opacity === state.currentItemOpacity)) return "unchanged";
  scene.mutateElement(element, { backgroundColor, fillStyle: state.currentItemFillStyle, opacity: state.currentItemOpacity });
  ShapeCache.delete(element);
  return "changed";
}

/** Original polygon computation, restyling, inherited membership and insertion.
 * A host supplies hit-testing and top-frame lookup; the scene owns mutation. */
export function fillBucketRegion(scene: Scene, state: Pick<AppState, "currentItemBackgroundColor" | "currentItemFillStyle" | "currentItemOpacity">, scenePointer: ScenePoint, hitElement: NonDeletedExcalidrawElement | null, frameAtPoint: () => string | null): BucketFillOutcome {
    // shared with the generic shape background, but a transparent fill would
    // be invisible, so fall back to a real color (appState is not mutated)
    const backgroundColor = getBucketFillBackgroundColor(
      state.currentItemBackgroundColor,
    );

    const elements = scene.getNonDeletedElements();
    const elementsMap = scene.getNonDeletedElementsMap();
    const point = pointFrom<GlobalPoint>(scenePointer.x, scenePointer.y);


    // gap bridging is covered by the default gapTolerance (a bucket-specific
    // constant): connector edges close visual gaps without distorting the
    // shape, so no zoom-dependent tuning is needed
    const result = computeBucketFillPolygon({ point, elements, elementsMap });

    if (!result.ok) {
      // no region could be derived, but the click still landed on existing
      // paint (e.g. an orphaned fill whose boundaries were deleted, or a
      // hand-drawn strokeless bg polygon on empty canvas) — restyling it is
      // the sensible outcome, and beats a toast
      if (hitElement && isBucketFillCompatible(hitElement)) {
        return restyleBucketFill(scene, state, hitElement);
      }
      if (result.reason === "too_complex") return "tooComplex";
      if (result.reason === "open_region" || result.reason === "too_small" || result.reason === "invalid_polygon") return "noRegion";
      return "unchanged";
    }

    // re-clicking an already-filled region shouldn't stack a duplicate:
    // restyle the existing fill with the current settings, or no-op when
    // nothing would change
    if (
      hitElement &&
      isRestylableFill({
        hitElement,
        scenePoints: result.scenePoints,
        elementsMap,
      })
    ) {
      return restyleBucketFill(scene, state, hitElement);
    }

    const { width, height } = getSizeFromPoints(result.scenePoints);
    // linear elements are normalized so points[0] must be [0, 0]; use the
    // first scene point as the element origin
    const [originX, originY] = result.scenePoints[0];
    const points = result.scenePoints.map((p) =>
      pointFrom<LocalPoint>(p[0] - originX, p[1] - originY),
    );

    const owner = result.ownerId ? elementsMap.get(result.ownerId) : null;
    // owner-less fills (regions formed by open lines) take their frame from
    // the click position and only inherit a group shared by every boundary
    const frameId = owner
      ? isFrameLikeElement(owner)
        ? owner.id
        : owner.frameId
      : frameAtPoint();
    const groupIds = owner
      ? owner.groupIds
      : result.boundaryElementIds
          .map((id) => elementsMap.get(id)?.groupIds)
          .filter((groupIds): groupIds is string[] => !!groupIds)
          .reduce(
            (common, groupIds) =>
              common === null
                ? groupIds
                : common.filter((groupId) => groupIds.includes(groupId)),
            null as string[] | null,
          ) ?? [];

    const fill = newLinearElement({
      type: "line",
      x: originX,
      y: originY,
      width,
      height,
      points,
      polygon: true,
      strokeColor: "transparent",
      backgroundColor,
      fillStyle: state.currentItemFillStyle,
      strokeWidth: 1,
      strokeStyle: "solid",
      roughness: 0,
      roundness: null,
      opacity: state.currentItemOpacity,
      frameId,
      groupIds,
      // no marker: fills are recognized by shape (`isBucketFillCompatible`),
      // since metadata would go stale the moment the user restyles the fill
    });

    // resolve the geometry's relative placement against the
    // deleted-inclusive array that `insertElementsAtIndex` operates on
    const anchorIndex = scene
      .getElementsIncludingDeleted()
      .findIndex((el) => el.id === result.insertion.elementId);
    scene.insertElementsAtIndex(
      [fill],
      anchorIndex < 0
        ? null
        : result.insertion.placement === "above"
        ? anchorIndex + 1
        : anchorIndex,
    );

    // Keep the bucket fill tool active and do NOT select the new fill, so the
    // user can keep filling regions back-to-back without re-selecting the tool
    // (even when the tool isn't locked).
    return "changed";
}

