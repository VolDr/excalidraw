import { register } from "./register";
import { actionUnbindTextCore, actionBindTextCore, actionWrapTextInContainerCore } from "./boundTextActionsCore";
export { unbindTextFromContainer, getStickyNoteInk, bindTextToContainer, pushContainerBelowText, wrapTextsInContainers } from "./boundTextActionsCore";
export const actionUnbindText = register({ ...actionUnbindTextCore });
export const actionBindText = register({ ...actionBindTextCore });
export const actionWrapTextInContainer = register({ ...actionWrapTextInContainerCore });
