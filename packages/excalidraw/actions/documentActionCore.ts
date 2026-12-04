import {
  Scene, getCoreGraphDefects, newElementWith, validateFractionalIndices,
  validateElbowPoints,
} from "@excalidraw/element";
import type { ExcalidrawElement } from "@excalidraw/element/types";
import type { AppState } from "../types";
import type { ActionName, ActionResult } from "./types";
import { canConvertIndependentShape, isConvertibleGenericType, isConvertibleLinearType } from "./shapeConversionCore";

/**
 * Execute an original synchronous action against an isolated Scene. Its
 * mutable algorithms (binding/frame repair, z-order, etc.) never see a
 * host's committed objects. Preserve source identities for unchanged
 * elements, including unknown imported data and normalized draft indices.
 */
export class DocumentActionTransaction {
  readonly scene: Scene;
  private readonly baseline: Map<string, string>;
  constructor(readonly source: readonly ExcalidrawElement[], readonly state: AppState) {
    this.scene = new Scene(structuredClone(source), { skipValidation: true });
    this.baseline = new Map(this.scene.getElementsIncludingDeleted().map((el) => [el.id, JSON.stringify(el)]));
  }

  adopt(name: ActionName, result: Exclude<ActionResult, false>, restorableIds: ReadonlySet<string> = new Set()): readonly ExcalidrawElement[] {
    if (!result.elements) return this.source;
    const previous = new Map(this.source.map((el) => [el.id, el]));
    const ids = new Set(result.elements.map((el) => el.id));
    if (ids.size !== result.elements.length || previous.size !== this.source.length ||
        this.source.some((el) => !ids.has(el.id))) {
      throw new Error("Action removed or duplicated an existing element ID");
    }
    const orderChanged = result.elements.length !== this.source.length ||
      result.elements.some((el, i) => this.source[i]?.id !== el.id);
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const lockAction = name === "toggleElementLock" || name === "unlockAllElements";
    const next = result.elements.map((candidate) => {
      const old = previous.get(candidate.id);
      const baseline = this.baseline.get(candidate.id);
      if (old && baseline !== undefined && baseline === JSON.stringify(candidate)) {
        return orderChanged && old.index !== candidate.index
          ? newElementWith(old, { index: candidate.index }, true) : old;
      }
      const approvedConversion = !!old && name === "toggleShapeSwitch" && canConvertIndependentShape(old) &&
        canConvertIndependentShape(candidate) &&
        ((isConvertibleGenericType(old.type) && isConvertibleGenericType(candidate.type)) ||
         (isConvertibleLinearType(old.type) && isConvertibleLinearType(candidate.type)));
      if (old && ((old.type !== candidate.type && !approvedConversion) || !same(old.customData, candidate.customData) ||
          (old.isDeleted && !candidate.isDeleted && !(name === "toggleWrap" && restorableIds.has(old.id))) ||
          (old.locked && !lockAction && !(name === "clearCanvas" && same({ ...old, isDeleted: true, version: candidate.version, versionNonce: candidate.versionNonce, updated: candidate.updated, index: candidate.index }, candidate))) || (old.locked !== candidate.locked && !lockAction))) {
        throw new Error("Action modified protected element data");
      }
      if (![candidate.x, candidate.y, candidate.width, candidate.height, candidate.angle].every(Number.isFinite) ||
          ((candidate.type === "arrow" || candidate.type === "line" || candidate.type === "freedraw") &&
            !candidate.points.every((p) => p.length === 2 && p.every(Number.isFinite))) ||
          (candidate.type === "arrow" && candidate.elbowed &&
            (!old || old.type !== "arrow" || !old.elbowed || validateElbowPoints(old.points)) &&
            !validateElbowPoints(candidate.points))) {
        throw new Error("Action produced invalid geometry");
      }
      if (!old) return candidate;
      const updated = orderChanged ? candidate : { ...candidate, index: old.index } as ExcalidrawElement;
      return updated.version > old.version ? updated : newElementWith(updated, { version: old.version + 1 }, true);
    });
    if (orderChanged) {
      validateFractionalIndices(next, { shouldThrow: true, ignoreLogs: true, includeBoundTextValidation: false });
    }
    const priorDefects = getCoreGraphDefects(this.source);
    if ([...getCoreGraphDefects(next)].some((defect) => !priorDefects.has(defect))) {
      throw new Error("Action introduced a broken element relationship");
    }
    return !orderChanged && next.every((el, i) => el === this.source[i]) ? this.source : next;
  }

  destroy() { this.scene.destroy(); }
}
