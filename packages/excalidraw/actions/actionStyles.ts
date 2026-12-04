import { register } from "./register";
import { actionCopyStylesCore, actionPasteStylesCore } from "./styleClipboardCore";
import { paintIcon } from "../components/icons";
export { copiedStyles } from "./styleClipboardCore";
export const actionCopyStyles = register({ ...actionCopyStylesCore, icon: paintIcon });
export const actionPasteStyles = register({ ...actionPasteStylesCore, icon: paintIcon });
