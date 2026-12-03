import { register } from "./register";
import { getNonDeletedElements, getSelectedGroupIds, isSomeElementSelected } from "@excalidraw/element";
import { IconButton } from "../components/IconButton";
import { UngroupIcon, GroupIcon } from "../components/icons";
import { t } from "../i18n";
import { getShortcutKey } from "../shortcut";
import { actionGroupCore, actionUngroupCore, enableActionGroup } from "./groupCore";

export const actionGroup = register({
  ...actionGroupCore,
  icon: (appState) => <GroupIcon theme={appState.theme} />,
  PanelComponent: ({ elements, appState, updateData, app }) => (
    <IconButton
      hidden={!enableActionGroup(appState, app)}
      type="button"
      icon={<GroupIcon theme={appState.theme} />}
      onClick={() => updateData(null)}
      title={`${t("labels.group")} — ${getShortcutKey("CtrlOrCmd+G")}`}
      aria-label={t("labels.group")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    ></IconButton>
  ),
});

export const actionUngroup = register({
  ...actionUngroupCore,
  icon: (appState) => <UngroupIcon theme={appState.theme} />,
  PanelComponent: ({ elements, appState, updateData }) => (
    <IconButton
      type="button"
      hidden={getSelectedGroupIds(appState).length === 0}
      icon={<UngroupIcon theme={appState.theme} />}
      onClick={() => updateData(null)}
      title={`${t("labels.ungroup")} — ${getShortcutKey("CtrlOrCmd+Shift+G")}`}
      aria-label={t("labels.ungroup")}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    ></IconButton>
  ),
});
