<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  let { label, children, onClose, busy = false, onKeys }: {
    label: string;
    children: Snippet;
    onClose: () => void;
    busy?: boolean;
    onKeys?: (event: KeyboardEvent) => void;
  } = $props();
  let dialog: HTMLDialogElement;
  let backdropDown = false;
  onMount(() => {
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  });
  function close(event: Event) {
    event.preventDefault();
    if (!busy) onClose();
  }
</script>

<dialog bind:this={dialog} aria-label={label} aria-busy={busy}
  oncancel={close}
  onkeydown={(event) => onKeys?.(event)}
  onpointerdown={(event) => { backdropDown = event.target === dialog; }}
  onclick={(event) => { if (backdropDown && event.target === dialog && !busy) onClose(); backdropDown = false; }}>
  <div class="content">
    {@render children()}
  </div>
</dialog>

<style>
  dialog { width: min(520px, calc(100vw - 32px)); max-height: min(84dvh, 720px); padding: 0; overflow: auto; margin: auto; border: 1px solid var(--native-border, #dadae2); border-radius: 12px; box-shadow: 0 12px 40px #0004; background: var(--native-surface, white); color: var(--native-text, #1b1b1f); }
  dialog::backdrop { background: #0007; }
  .content { display: grid; gap: 8px; padding: 16px; }
</style>
