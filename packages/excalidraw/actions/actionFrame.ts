import { register } from "./register";
import { actionSelectAllElementsInFrameCore, actionRemoveAllElementsFromFrameCore, actionupdateFrameRenderingCore, actionWrapSelectionInFrameCore } from "./frameActionsCore";
export { getFrameToUnwrap, unwrapFrame, wrapInFrame } from "./frameActionsCore";
export const actionSelectAllElementsInFrame = register({ ...actionSelectAllElementsInFrameCore });
export const actionRemoveAllElementsFromFrame = register({ ...actionRemoveAllElementsFromFrameCore });
export const actionupdateFrameRendering = register({ ...actionupdateFrameRenderingCore });
export const actionWrapSelectionInFrame = register({ ...actionWrapSelectionInFrameCore });
