import { register } from "./register";
import { abacusIcon } from "../components/icons";
import { actionToggleStatsCore } from "./actionToggleStatsCore";
export const actionToggleStats = register({ ...actionToggleStatsCore, icon: abacusIcon });
