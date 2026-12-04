import { register } from "./register";
import { LockedIcon, UnlockedIcon } from "../components/icons";
import { getSelectedElements } from "@excalidraw/element";
import { actionToggleElementLockCore, actionUnlockAllElementsCore, shouldLock } from "./elementLockCore";

export const actionToggleElementLock = register({
  ...actionToggleElementLockCore,
  icon: (appState, elements) => {
    const selectedElements = getSelectedElements(elements, appState);
    return shouldLock(selectedElements) ? LockedIcon : UnlockedIcon;
  },
});

export const actionUnlockAllElements = register({
  ...actionUnlockAllElementsCore,
  icon: UnlockedIcon,
});
