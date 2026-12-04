import { register } from "./register";
import { actionTextAutoResizeCore } from "./textAutoResizeCore";
export const actionTextAutoResize = register({ ...actionTextAutoResizeCore, icon: null });
