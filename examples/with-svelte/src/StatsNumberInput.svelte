<script lang="ts">
  import { onDestroy } from "svelte";
  import type { NumericStatsField } from "@excalidraw/excalidraw/headless";
  import type { SceneFile } from "./native/scene";

  type Props = {
    field: NumericStatsField;
    label: string;
    document: SceneFile;
    selectionKey: string;
    disabled: boolean;
    onCommit: (value: number, source: SceneFile, key: string) => void;
    onDragStart: (source: SceneFile, key: string) => boolean;
    onDrag: (delta: number, step: boolean, finalize: boolean) => void;
    onDragCancel: () => void;
  };
  let { field, label, document, selectionKey, disabled, onCommit, onDragStart, onDrag, onDragCancel }: Props = $props();
  let editing = $state(false);
  let draft = $state("");
  let baseline: { document: SceneFile; selectionKey: string } | null = null;
  let input: HTMLInputElement;
  let shown = $derived(field.value === "Mixed" ? "" : String(field.value));

  let dragging = $state(false);
  let pointer: { id: number; x: number; source: SceneFile; key: string } | null = null;
  let frame: number | null = null;
  let pending = { delta: 0, step: false };
  function clearFrame() { if (frame !== null) cancelAnimationFrame(frame); frame = null; }
  function cancelDrag() {
    if (!pointer) return;
    clearFrame();
    pointer = null;
    dragging = false;
    onDragCancel();
  }
  onDestroy(cancelDrag);
  $effect(() => {
    if (dragging && pointer && (pointer.source !== document || pointer.key !== selectionKey || disabled || !field.editable)) cancelDrag();
  });
  function dragStart(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary || disabled || !field.editable || pointer) return;
    event.preventDefault();
    event.stopPropagation();
    if (editing) { baseline = null; editing = false; input.blur(); }
    if (!onDragStart(document, selectionKey)) return;
    const target = event.currentTarget as HTMLButtonElement;
    target.focus({ preventScroll: true });
    try { target.setPointerCapture(event.pointerId); }
    catch { onDragCancel(); return; }
    pointer = { id: event.pointerId, x: event.clientX, source: document, key: selectionKey };
    pending = { delta: 0, step: false };
    dragging = true;
  }
  function dragMove(event: PointerEvent) {
    if (!pointer || pointer.id !== event.pointerId) return;
    pending = { delta: Math.trunc((event.clientX - pointer.x) / 2), step: event.shiftKey };
    if (frame === null) frame = requestAnimationFrame(() => {
      frame = null;
      if (pointer) onDrag(pending.delta, pending.step, false);
    });
  }
  function dragEnd(event: PointerEvent) {
    if (!pointer || pointer.id !== event.pointerId) return;
    const delta = Math.trunc((event.clientX - pointer.x) / 2);
    clearFrame();
    pointer = null;
    dragging = false;
    onDrag(delta, event.shiftKey, true);
  }
  function labelKeys(event: KeyboardEvent) {
    if (event.key === "Escape" && pointer) { event.preventDefault(); event.stopPropagation(); cancelDrag(); }
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); input.focus(); }
  }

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

<div class="stats-field">
  <button type="button" class="drag-label" class:dragging disabled={disabled || !field.editable}
    aria-label={label} onpointerdown={dragStart} onpointermove={dragMove} onpointerup={dragEnd}
    onpointercancel={cancelDrag} onlostpointercapture={cancelDrag} onkeydown={labelKeys} onclick={() => { if (!dragging) input.focus(); }}>{label}</button>
  <input bind:this={input} type="text" inputmode="decimal" autocomplete="off"
    aria-label={label} value={editing ? draft : shown} placeholder={field.value === "Mixed" ? "—" : ""}
    disabled={disabled || !field.editable} onfocus={begin}
    oninput={(event) => draft = event.currentTarget.value} onblur={finish} onkeydown={keydown} />
</div>

<style>
  .stats-field { display: flex; align-items: center; gap: 8px; justify-content: space-between; font-size: 13px; }
  .drag-label { flex: 1; text-align: start; padding: 5px 0; border: 0; color: inherit; background: transparent; font: inherit; cursor: ew-resize; touch-action: none; user-select: none; }
  .drag-label.dragging { cursor: grabbing; }
  .drag-label:disabled { cursor: default; opacity: .65; }
  @media (pointer: coarse) { .drag-label, input { min-height: 36px; } }
  input { box-sizing: border-box; width: 92px; min-width: 0; border: 1px solid #9995; border-radius: 6px; background: transparent; color: inherit; padding: 5px 8px; font: inherit; font-variant-numeric: tabular-nums; }
  input:focus-visible { outline: 2px solid var(--color-primary, #6965db); outline-offset: 1px; }
  input:disabled { opacity: .65; }
</style>
