<script lang="ts">
  import type { NumericStatsField } from "@excalidraw/excalidraw/headless";
  import type { SceneFile } from "./native/scene";

  type Props = {
    field: NumericStatsField;
    label: string;
    document: SceneFile;
    selectionKey: string;
    disabled: boolean;
    onCommit: (value: number, source: SceneFile, key: string) => void;
  };
  let { field, label, document, selectionKey, disabled, onCommit }: Props = $props();
  let editing = $state(false);
  let draft = $state("");
  let baseline: { document: SceneFile; selectionKey: string } | null = null;
  let input: HTMLInputElement;
  let shown = $derived(field.value === "Mixed" ? "" : String(field.value));

  function begin() {
    baseline = { document, selectionKey };
    draft = shown;
    editing = true;
    input.select();
  }
  function finish() {
    const source = baseline;
    const value = Number(draft);
    const changed = draft.trim() && (field.value === "Mixed" || value !== field.value);
    baseline = null;
    editing = false;
    if (source && source.document === document && source.selectionKey === selectionKey &&
        !disabled && field.editable && changed && Number.isFinite(value)) {
      onCommit(value, source.document, source.selectionKey);
    }
  }
  function keydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      baseline = null;
      editing = false;
      input.blur();
    } else if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      input.blur();
    }
  }
</script>

<label class="stats-field">
  <span>{label}</span>
  <input bind:this={input} type="text" inputmode="decimal" autocomplete="off"
    value={editing ? draft : shown} placeholder={field.value === "Mixed" ? "—" : ""}
    disabled={disabled || !field.editable} onfocus={begin}
    oninput={(event) => draft = event.currentTarget.value} onblur={finish} onkeydown={keydown} />
</label>

<style>
  .stats-field { display: flex; align-items: center; gap: 8px; justify-content: space-between; font-size: 13px; }
  .stats-field span { flex: 1; }
  input { box-sizing: border-box; width: 92px; min-width: 0; border: 1px solid #9995; border-radius: 6px; background: transparent; color: inherit; padding: 5px 8px; font: inherit; font-variant-numeric: tabular-nums; }
  input:focus-visible { outline: 2px solid var(--color-primary, #6965db); outline-offset: 1px; }
  input:disabled { opacity: .65; }
</style>
