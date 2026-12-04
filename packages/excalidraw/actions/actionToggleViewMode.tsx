import { register } from "./register";
import { eyeIcon } from "../components/icons";
import { actionToggleViewModeCore } from "./actionToggleViewModeCore";
export const actionToggleViewMode = register({ ...actionToggleViewModeCore, icon: eyeIcon });
