import { register } from "./register";
import { magnetIcon } from "../components/icons";
import { actionToggleObjectsSnapModeCore } from "./actionToggleObjectsSnapModeCore";
export const actionToggleObjectsSnapMode = register({ ...actionToggleObjectsSnapModeCore, icon: magnetIcon });
