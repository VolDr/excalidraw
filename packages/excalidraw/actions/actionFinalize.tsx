import { t } from "../i18n";
import { done } from "../components/icons";
import { IconButton } from "../components/IconButton";
import { register } from "./register";
import { actionFinalizeCore, type FinalizeActionData } from "./finalizeActionCore";

export const actionFinalize = register<FinalizeActionData>({
  ...actionFinalizeCore,
  PanelComponent: ({ appState, updateData, data }) => (
    <IconButton
      type="button"
      icon={done}
      title={t("buttons.done")}
      aria-label={t("buttons.done")}
      onClick={updateData}
      visible={appState.multiElement != null}
      size={data?.size || "medium"}
      style={{ pointerEvents: "all" }}
    />
  ),
});
