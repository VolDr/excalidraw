import { KEYS, normalizeLink } from "@excalidraw/common";
import { getNonDeletedElements, isEmbeddableElement, newElementWith, CaptureUpdateAction } from "@excalidraw/element";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import { getSelectedElements } from "../scene";
import type { UIAppState } from "../types";
import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

export const getContextMenuLabel = (
  elements: readonly NonDeletedExcalidrawElement[],
  appState: UIAppState,
) => {
  const selectedElements = getSelectedElements(elements, appState);
  const label = isEmbeddableElement(selectedElements[0])
    ? "labels.link.editEmbed"
    : selectedElements[0]?.link
    ? "labels.link.edit"
    : "labels.link.create";
  return label;
};

export const isSafeNativeLink = (link: string) => {
  try {
    const url = new URL(link, window.location.href);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol);
  } catch { return false; }
};

export const actionLinkCore = {
  name: "hyperlink",
  label: (elements, appState) =>
    getContextMenuLabel(getNonDeletedElements(elements), appState),
  perform: (elements, appState, value?: { link: string }) => {
    if (value && typeof value.link === "string") {
      const selected = getSelectedElements(elements, appState);
      if (selected.length !== 1 || selected[0].locked || isEmbeddableElement(selected[0])) return false;
      const link = normalizeLink(value.link) || null;
      if (link && !isSafeNativeLink(link)) throw new Error("Unsupported hyperlink protocol");
      return {
        elements: elements.map(el => el.id === selected[0].id ? newElementWith(el, { link }) : el),
        appState: { showHyperlinkPopup: false },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      };
    }
    if (appState.showHyperlinkPopup === "editor") {
      return false;
    }

    return {
      elements,
      appState: {
        ...appState,
        showHyperlinkPopup: "editor",
        openMenu: null,
      },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    };
  },
  trackEvent: { category: "hyperlink", action: "click" },
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.K,
  predicate: (elements, appState) => {
    const selectedElements = getSelectedElements(elements, appState);
    return selectedElements.length === 1;
  },
} satisfies Action<{ link: string }, SceneActionHost>;
