import { register } from "./register";
import { getNonDeletedElements, getSelectAllElementIds } from "@excalidraw/element";
import { selectAllIcon } from "../components/icons";
import { actionSelectAllCore } from "./selectAllCore";

export const actionSelectAll = register({
  ...actionSelectAllCore,
  icon: selectAllIcon,
});
