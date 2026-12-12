<script lang="ts">
  import NativeModal from "./NativeModal.svelte";
  import { newTextElement } from "@excalidraw/element";
  import type { ChartType, ExcalidrawElement } from "@excalidraw/element/types";
  import { exportScene, renderSpreadsheet, isSpreadsheetValidForChartType, t, type Spreadsheet } from "@excalidraw/excalidraw/headless";
  let { data, rawText, theme, onInsert, onClose }: {
    data: Spreadsheet; rawText: string; theme: "light" | "dark";
    onInsert: (elements: readonly ExcalidrawElement[]) => void; onClose: () => void;
  } = $props();
  let colorSeed = $state(Math.random());
  type Choice = { type: ChartType | "plaintext"; label: string; elements: readonly ExcalidrawElement[] };
  let choices = $derived.by(() => {
    const result: Choice[] = [];
    for (const type of ["bar", "line", "radar"] as const) {
      if (!isSpreadsheetValidForChartType(data, type)) continue;
      const elements = renderSpreadsheet(type, data, 0, 0, colorSeed);
      if (elements) result.push({ type, label: t(type === "bar" ? "labels.chartType_bar" : type === "line" ? "labels.chartType_line" : "labels.chartType_radar"), elements });
    }
    if (rawText) result.push({ type: "plaintext", label: t("labels.chartType_plaintext"), elements: [newTextElement({ text: rawText, x: 0, y: 0 })] });
    return result;
  });
  function preview(node: HTMLDivElement, elements: readonly ExcalidrawElement[]) {
    let generation = 0;
    async function render(items: readonly ExcalidrawElement[]) {
      const current = ++generation;
      try {
        const svg = await exportScene({
          type: "svg", data: { elements: items, files: null },
          config: { skipInliningFonts: true, theme, canvasBackgroundColor: false },
        });
        if (current !== generation) return;
        svg.querySelector(".style-fonts")?.remove();
        node.replaceChildren(svg);
      } catch {
        if (current === generation) node.replaceChildren();
      }
    }
    void render(elements);
    return { update: render, destroy() { generation++; node.replaceChildren(); } };
  }
</script>

<NativeModal label={t("labels.pasteCharts")} {onClose}>
  <header>
    <strong>{t("labels.pasteCharts")}</strong>
    <button type="button" aria-label="↻" title="↻" onclick={() => colorSeed = Math.random()}>↻</button>
    <button type="button" onclick={onClose}>{t("buttons.cancel")}</button>
  </header>
  <div class="choices">
    {#each choices as choice (choice.type)}
      <button type="button" aria-label={choice.label} onclick={() => onInsert(choice.elements)}>
        <div class="preview" use:preview={choice.elements}></div>
        <span>{choice.label}</span>
      </button>
    {/each}
  </div>
</NativeModal>

<style>
  header { display:flex; gap:8px; align-items:center; }
  header strong { margin-right:auto; }
  .choices { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:8px; }
  button { font:inherit; color:inherit; background:var(--native-surface, white); border:1px solid var(--native-border,#ddd); border-radius:8px; padding:8px; cursor:pointer; }
  .choices button { display:grid; gap:8px; text-align:center; }
  .preview { height:110px; display:grid; place-items:center; overflow:hidden; }
  .preview :global(svg) { width:100%; height:100%; }
</style>
