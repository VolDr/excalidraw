


import { IconButton } from "../components/IconButton";
import { cropIcon } from "../components/icons";
import { t } from "../i18n";

import { register } from "./register";

import { actionToggleCropEditorCore } from "./cropActionCore";

export const actionToggleCropEditor = register({
  ...actionToggleCropEditorCore,
  icon: cropIcon,
  PanelComponent: ({ appState, updateData, app }) => {
    const label = t("helpDialog.cropStart");

    return (
      <IconButton
        type="button"
        icon={cropIcon}
        title={label}
        aria-label={label}
        onClick={() => updateData(null)}
      />
    );
  },
});
