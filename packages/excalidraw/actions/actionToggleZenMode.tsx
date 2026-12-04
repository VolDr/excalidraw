import { register } from "./register";
import { coffeeIcon } from "../components/icons";
import { actionToggleZenModeCore } from "./actionToggleZenModeCore";
export const actionToggleZenMode = register({ ...actionToggleZenModeCore, icon: coffeeIcon });
