import { register } from "./register";
import { messageCircleIcon } from "../components/icons";
import { actionToggleShowHintsCore } from "./actionToggleShowHintsCore";
export const actionToggleShowHints = register({ ...actionToggleShowHintsCore, icon: messageCircleIcon });
