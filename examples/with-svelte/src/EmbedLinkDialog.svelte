<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "@excalidraw/excalidraw/headless";
  import { resolveNativeEmbed } from "./native/embeds";
  let { initial, onSave, onCancel }: { initial: string; onSave: (value: string) => boolean; onCancel: () => void } = $props();
  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let value = $state(initial);
  let error = $state(false);
  onMount(() => {
    const previous = document.activeElement;
    dialog.showModal();
    input.focus();
    input.select();
    return () => {
      if (dialog.open) dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  });
  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!resolveNativeEmbed(value) || !onSave(value)) error = true;
  }
</script>

<dialog bind:this={dialog} oncancel={(event) => { event.preventDefault(); onCancel(); }} aria-labelledby="embed-title">
  <form onsubmit={submit}>
    <h2 id="embed-title">{t("labels.link.labelEmbed")}</h2>
    <label for="embed-url">{t("labels.link.hint")}</label>
    <input id="embed-url" bind:this={input} bind:value type="text" inputmode="url" autocomplete="off" placeholder="https://…" required aria-invalid={error} oninput={() => error = false} />
    {#if error}<p role="alert">{t("alerts.invalidEmbedLink")}</p>{/if}
    <div class="buttons">
      <button type="button" onclick={onCancel}>{t("buttons.cancel")}</button>
      <button type="submit">{t("buttons.save")}</button>
    </div>
  </form>
</dialog>

<style>
  dialog { width: min(460px, calc(100vw - 32px)); max-height: 85dvh; overflow: auto; padding: 20px; border: 1px solid var(--native-border, #dadae2); border-radius: 12px; color: var(--native-text, #1b1b1f); background: var(--native-surface, white); }
  dialog::backdrop { background: #0007; }
  form { display: grid; gap: 12px; }
  h2 { margin: 0; font-size: 1.1rem; }
  input { width: 100%; min-width: 0; padding: 10px; font: inherit; color: inherit; background: transparent; border: 1px solid var(--native-border, #dadae2); border-radius: 6px; }
  .buttons { display: flex; justify-content: flex-end; gap: 8px; }
  button { padding: 8px 14px; min-height: 38px; border-radius: 7px; color: inherit; background: transparent; border: 1px solid var(--native-border, #dadae2); cursor: pointer; }
  p { color: #b91c1c; margin: 0; font-size: 13px; }
</style>
