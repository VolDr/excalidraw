declare module "virtual:excalidraw-fallback" {
  export const hasFullEditor: boolean;
  export const loadFullEditor: null | (() => Promise<typeof import("./ExcalidrawEditor.svelte")>);
}
