import { flipHorizontal, flipVertical } from "../components/icons";
import { register } from "./register";
import { actionFlipHorizontalCore, actionFlipVerticalCore } from "./flipCore";

export const actionFlipHorizontal = register({ ...actionFlipHorizontalCore, icon: flipHorizontal });
export const actionFlipVertical = register({ ...actionFlipVerticalCore, icon: flipVertical });
