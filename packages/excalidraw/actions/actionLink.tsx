import {
  getNonDeletedElements,
  isEmbeddableElement,
} from "@excalidraw/element";



import { IconButton } from "../components/IconButton";
import { getContextMenuLabel } from "./hyperlinkCore";
import { LinkIcon } from "../components/icons";
import { t } from "../i18n";
import { getSelectedElements } from "../scene";
import { getShortcutKey } from "../shortcut";

import { register } from "./register";

import { actionLinkCore } from "./hyperlinkCore";

export const actionLink = register({
  ...actionLinkCore,
  icon: LinkIcon,
  PanelComponent: ({ elements, appState, updateData }) => {
    const selectedElements = getSelectedElements(elements, appState);

    return (
      <IconButton
        type="toggle"
        icon={LinkIcon}
        aria-label={t(
          getContextMenuLabel(getNonDeletedElements(elements), appState),
        )}
        title={`${
          isEmbeddableElement(elements[0])
            ? t("labels.link.labelEmbed")
            : t("labels.link.label")
        } - ${getShortcutKey("CtrlOrCmd+K")}`}
        onSelect={() => updateData(null)}
        checked={selectedElements.length === 1 && !!selectedElements[0].link}
      />
    );
  },
});
