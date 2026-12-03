<script lang="ts">
  import { onMount } from "svelte";
  import { t, type ActionName } from "@excalidraw/excalidraw/headless";
  type Command = { name: ActionName; label: string };
  let { commands, x, y, onRun, onClose }: {
    commands: Command[]; x: number; y: number;
    onRun: (name: ActionName) => void; onClose: () => void;
  } = $props();
  let menu: HTMLDivElement;
  let left = $state(x);
  let top = $state(y);
  let index = $state(0);
  function focusItem(next: number) {
    if (!commands.length) return;
    index = (next + commands.length) % commands.length;
    menu.querySelectorAll<HTMLButtonElement>("[role=menuitem]")[index]?.focus({ preventScroll: true });
    menu.querySelectorAll<HTMLButtonElement>("[role=menuitem]")[index]?.scrollIntoView({ block: "nearest" });
  }
  function fit() {
    const rect = menu.getBoundingClientRect();
    left = Math.max(8, Math.min(x, innerWidth - rect.width - 8));
    top = Math.max(8, Math.min(y, innerHeight - rect.height - 8));
  }
  onMount(() => {
    fit();
    focusItem(0);
    const outside = (event: PointerEvent) => { if (!menu.contains(event.target as Node)) onClose(); };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("resize", fit);
    };
  });
  function keys(event: KeyboardEvent) {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault(); onClose();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault(); focusItem(index + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault(); focusItem(event.key === "Home" ? 0 : commands.length - 1);
    }
    event.stopPropagation();
  }
</script>

<div class="context" bind:this={menu} role="menu" aria-label={t("buttons.menu")} style:left={left + "px"} style:top={top + "px"} onkeydown={keys}>
  {#each commands as command, i (command.name)}
    <button role="menuitem" tabindex={i === index ? 0 : -1} onfocus={() => index = i} onclick={() => onRun(command.name)}>{command.label}</button>
  {/each}
</div>

<style>
  .context { position: fixed; z-index: 80; width: min(260px, calc(100vw - 16px)); max-height: min(420px, calc(100dvh - 16px)); overflow: auto; display: grid; padding: 5px; background: var(--native-surface, white); color: var(--native-text, #1b1b1f); border: 1px solid var(--native-border, #dadae2); border-radius: 8px; box-shadow: 0 8px 26px #0003; }
  button { display: block; text-align: start; font: inherit; color: inherit; border: 0; border-radius: 4px; background: transparent; padding: 9px 12px; cursor: pointer; }
  button:hover, button:focus-visible { background: var(--native-selected, #e8e7fa); outline: none; }
  @media (pointer: coarse) { button { min-height: 42px; } }
</style>
