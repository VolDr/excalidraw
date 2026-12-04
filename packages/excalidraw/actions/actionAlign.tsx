import { register } from "./register";
import { getNonDeletedElements } from "@excalidraw/element";
import { IconButton } from "../components/IconButton";
import {
  AlignBottomIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlignTopIcon,
  CenterHorizontallyIcon,
  CenterVerticallyIcon,
} from "../components/icons";
import { t } from "../i18n";
import { isSomeElementSelected } from "../scene";
import { getShortcutKey } from "../shortcut";
import { actionAlignTopCore, actionAlignBottomCore, actionAlignLeftCore, actionAlignRightCore, actionAlignVerticallyCenteredCore, actionAlignHorizontallyCenteredCore, alignActionsPredicate } from "./alignCore";
export { alignActionsPredicate } from "./alignCore";

export const actionAlignTop = register({
  ...actionAlignTopCore,
  icon: AlignTopIcon,
  PanelComponent: ({ elements, appState, updateData, app }) => (
    <IconButton
      hidden={!alignActionsPredicate(appState, app)}
      type="button"
      icon={AlignTopIcon}
      onClick={() => updateData(null)}
      title={`${t("labels.alignTop")} — ${getShortcutKey(
        "CtrlOrCmd+Shift+Up",
      )}`}
      aria-label={t("labels.alignTop")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    />
  ),
});

export const actionAlignBottom = register({
  ...actionAlignBottomCore,
  icon: AlignBottomIcon,
  PanelComponent: ({ elements, appState, updateData, app }) => (
    <IconButton
      hidden={!alignActionsPredicate(appState, app)}
      type="button"
      icon={AlignBottomIcon}
      onClick={() => updateData(null)}
      title={`${t("labels.alignBottom")} — ${getShortcutKey(
        "CtrlOrCmd+Shift+Down",
      )}`}
      aria-label={t("labels.alignBottom")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    />
  ),
});

export const actionAlignLeft = register({
  ...actionAlignLeftCore,
  icon: AlignLeftIcon,
  PanelComponent: ({ elements, appState, updateData, app }) => (
    <IconButton
      hidden={!alignActionsPredicate(appState, app)}
      type="button"
      icon={AlignLeftIcon}
      onClick={() => updateData(null)}
      title={`${t("labels.alignLeft")} — ${getShortcutKey(
        "CtrlOrCmd+Shift+Left",
      )}`}
      aria-label={t("labels.alignLeft")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    />
  ),
});

export const actionAlignRight = register({
  ...actionAlignRightCore,
  icon: AlignRightIcon,
  PanelComponent: ({ elements, appState, updateData, app }) => (
    <IconButton
      hidden={!alignActionsPredicate(appState, app)}
      type="button"
      icon={AlignRightIcon}
      onClick={() => updateData(null)}
      title={`${t("labels.alignRight")} — ${getShortcutKey(
        "CtrlOrCmd+Shift+Right",
      )}`}
      aria-label={t("labels.alignRight")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    />
  ),
});

export const actionAlignVerticallyCentered = register({
  ...actionAlignVerticallyCenteredCore,
  icon: CenterVerticallyIcon,
  PanelComponent: ({ elements, appState, updateData, app }) => (
    <IconButton
      hidden={!alignActionsPredicate(appState, app)}
      type="button"
      icon={CenterVerticallyIcon}
      onClick={() => updateData(null)}
      title={t("labels.centerVertically")}
      aria-label={t("labels.centerVertically")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    />
  ),
});

export const actionAlignHorizontallyCentered = register({
  ...actionAlignHorizontallyCenteredCore,
  icon: CenterHorizontallyIcon,
  PanelComponent: ({ elements, appState, updateData, app }) => (
    <IconButton
      hidden={!alignActionsPredicate(appState, app)}
      type="button"
      icon={CenterHorizontallyIcon}
      onClick={() => updateData(null)}
      title={t("labels.centerHorizontally")}
      aria-label={t("labels.centerHorizontally")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    />
  ),
});
