import { gridIcon } from "../components/icons";
import { register } from "./register";
import { gridModeActionCore } from "./gridModeCore";

export const actionToggleGridMode = register({ ...gridModeActionCore, icon: gridIcon });
