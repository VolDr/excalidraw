import { MOBILE_ACTION_BUTTON_BG } from "@excalidraw/common";
import { getNonDeletedElements } from "@excalidraw/element";
import { t } from "../i18n";
import { isSomeElementSelected } from "../scene";
import { TrashIcon } from "../components/icons";
import { IconButton } from "../components/IconButton";
import { useStylesPanelMode } from "../components/App";
import { register } from "./register";
import { actionDeleteSelectedCore } from "./deleteSelectedCore";

export const actionDeleteSelected = register<{ withFrameChildren?: boolean } | null>({
  ...actionDeleteSelectedCore,
  icon: TrashIcon,
  PanelComponent: ({ elements, appState, updateData, app }) => {
    const isMobile = useStylesPanelMode() === "mobile";

    return (
      <IconButton
        type="button"
        icon={TrashIcon}
        title={t("labels.delete")}
        aria-label={t("labels.delete")}
        onClick={() => updateData(null)}
        disabled={
          !isSomeElementSelected(getNonDeletedElements(elements), appState)
        }
        style={{
          ...(isMobile && appState.openPopup !== "compactOtherProperties"
            ? MOBILE_ACTION_BUTTON_BG
            : {}),
        }}
      />
    );
  },
});
