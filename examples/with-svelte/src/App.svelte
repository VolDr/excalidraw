<script lang="ts">
  import { onMount } from "svelte";
  import NativeEditor from "./NativeEditor.svelte";
  import { hasFullEditor, loadFullEditor } from "virtual:excalidraw-fallback";
  import { WorkspaceStorage } from "./native/workspaceStorage";
  import { NativeRoom, createRoomScene, prepareRoomCommit, type RoomState, type RoomCursor, type RoomPresence, type RoomViewport } from "./native/room";
  import { generateCollaborationLinkData, getCollaborationLinkData, t as translate, getLanguage, languages, setLanguage, subscribeLanguage, fileOpen, fileSave, getFileHandleType, getDefaultAppState, resaveAsImageWithScene, parseFileContents } from "@excalidraw/excalidraw/headless";
  import { isNonDeletedElement } from "@excalidraw/element";

  import type { ExportSceneData } from "@excalidraw/excalidraw";
  import type { AppState, BinaryFiles, LibraryItems } from "@excalidraw/excalidraw/types";
  import {
    blankScene,
    parseScene,
    serializeScene,
    type SceneFile,
  } from "./native/scene";

  let langCode = $state(getLanguage().code);
  let localeRevision = $state(0);
  function t(...args: Parameters<typeof translate>) { void localeRevision; return translate(...args); }
  async function chooseLanguage(code: string) {
    const language = languages.find((item) => item.code === code);
    if (!language) return;
    await setLanguage(language);
    if (getLanguage().code === code) {
      try { localStorage.setItem("excalidraw-svelte-language", code); } catch { /* optional preference */ }
    }
  }

  let theme = $state<"light" | "dark">("light");
  let mode = $state<"native" | "full">("native");
  let scene = $state.raw<SceneFile>(blankScene());
  let documentEpoch = $state(0);
  let committedScene = $state.raw<SceneFile>(scene);
  let interactionEpoch = $state(0);
  let library = $state.raw<LibraryItems>([]);
  let ready = $state(false);
  let storageStatus = $state("");
  let storage: WorkspaceStorage | null = null;
  let status = $state("");
  let exportingImage = $state(false);
  let activeFileHandle = $state.raw<FileSystemFileHandle | null>(null);
  let fileBusy = $state(false);
  // Import the React code only on demand, when the user opens full Excalidraw.
  let FullEditor = $state<any>(null);

  let room: NativeRoom | null = null;
  let privateScene: SceneFile | null = null;
  let roomLink = $state("");
  let joinLink = $state("");
  let username = $state("");
  let roomState = $state<RoomState>("disconnected");
  let roomReady = $state(false);
  let roomBusy = $state(false);
  let roomCursors = $state.raw<RoomCursor[]>([]);
  let roomPresence = $state.raw<RoomPresence[]>([]);
  let followedId = $state<string | null>(null);
  let followedViewport = $state.raw<RoomViewport | null>(null);
  let shareOpen = $state(false);
  let snapshotLink = $state("");
  let snapshotInput = $state("");
  let snapshotBusy = $state(false);

  onMount(() => {
    const unsubscribeLanguage = subscribeLanguage((language) => { langCode = language.code; localeRevision++; });
    let alive = true;
    const restore = async () => {
      try {
        storage = new WorkspaceStorage();
        const saved = await storage.load();
        if (!alive) return;
        if (saved) {
          scene = committedScene = saved.scene;
          theme = saved.theme;
          library = saved.library;
          documentEpoch++;
        }
      } catch (error) {
        if (!alive) return;
        storage = null;
        storageStatus = error instanceof Error ? error.message : t("native.storageUnavailable");
      } finally {
        if (alive) ready = true;
      }
    };
    void restore();
    if (location.hash.startsWith("#room=")) {
      joinLink = location.href;
      shareOpen = true;
    } else if (location.hash.startsWith("#json=")) {
      snapshotInput = location.href;
      shareOpen = true;
    }
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (room?.hasUnsavedChanges) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      alive = false;
      unsubscribeLanguage();
      window.removeEventListener("beforeunload", beforeUnload);
      room?.close();
    };
  });

  function persistWorkspace() {
    if (!ready || !storage || room) return;
    void storage.save({ scene: committedScene, theme, library }).then(() => {
      storageStatus = "";
    }, (error) => {
      storageStatus = error instanceof Error ? error.message : t("native.storageFailed");
    });
  }

  function sceneChanged(next: SceneFile) {
    scene = next;
  }

  function sceneCommitted(next: SceneFile) {
    if (room) {
      scene = committedScene = prepareRoomCommit(committedScene, next);
      room.changed();
      return;
    }
    scene = committedScene = next;
    persistWorkspace();
  }

  function fullSceneChanged(next: SceneFile) {
    sceneCommitted(next);
  }

  function libraryChanged(next: LibraryItems) {
    library = next;
    persistWorkspace();
  }

  function toggleTheme() {
    theme = theme === "light" ? "dark" : "light";
    persistWorkspace();
  }

  async function switchMode(next: "native" | "full") {
    if (!hasFullEditor || !loadFullEditor || room || roomBusy || fileBusy) return;
    if (next === mode) return;
    activeFileHandle = null;
    if (next === "native") {
      mode = next;
      return;
    }

    // The fallback receives the last durable snapshot, never a pointer preview.
    scene = committedScene;
    mode = "full";
    if (!FullEditor) {
      try {
        const module = await loadFullEditor();
        FullEditor = module.default;
      } catch (error) {
        status = error instanceof Error ? error.message : t("native.fullLoadFailed");
        mode = "native";
      }
    }
  }

  async function startRoom(creating: boolean) {
    if (!ready || room || roomBusy || fileBusy || mode !== "native") return;
    roomBusy = true;
    status = "";
    try {
      const link = creating
        ? await generateCollaborationLinkData()
        : getCollaborationLinkData(new URL(joinLink, location.href).href);
      if (!link) throw new Error(t("native.invalidRoom"));
      privateScene = committedScene;
      scene = committedScene = creating ? createRoomScene(privateScene) : blankScene();
      documentEpoch++;
      roomReady = false;
      roomState = "connecting";
      const client = new NativeRoom({
        link, creating, username: username.trim() || t("native.participant"),
        getScene: () => committedScene,
        onScene: (next, cancelPreview) => {
          if (room !== client) return;
          const previewActive = scene !== committedScene;
          scene = committedScene = next;
          if (cancelPreview || previewActive) interactionEpoch++;
        },
        onState: (next) => {
          if (room !== client) return;
          roomState = next;
          if (next === "active") roomReady = true;
        },
        onError: (message) => { if (room === client) status = message; },
        onCursors: (cursors) => { if (room === client) roomCursors = cursors; },
        onPresence: (members) => { if (room === client) roomPresence = members; },
        onFollow: (id) => { if (room === client) { followedId = id; followedViewport = null; } },
        onViewport: (bounds) => { if (room === client) followedViewport = bounds; },
      });
      room = client;
      roomLink = client.link;
      client.start();
      history.replaceState(null, "", roomLink);
    } catch (error) {
      room?.close();
      room = null;
      if (privateScene) scene = committedScene = privateScene;
      privateScene = null;
      roomLink = "";
      roomReady = false;
      roomCursors = [];
      roomPresence = [];
      followedId = null;
      followedViewport = null;
      documentEpoch++;
      status = error instanceof Error ? error.message : t("native.roomOpenFailed");
    } finally { roomBusy = false; }
  }

  async function leaveRoom(force = false) {
    if (!room || roomBusy || fileBusy) return;
    if (force && !confirm(t("native.discardRoom"))) return;
    roomBusy = true;
    try {
      scene = committedScene;
      if (!force) await room.flush();
      room.close();
      room = null;
      roomLink = "";
      roomReady = false;
      roomCursors = [];
      roomPresence = [];
      followedId = null;
      followedViewport = null;
      if (privateScene) scene = committedScene = privateScene;
      privateScene = null;
      documentEpoch++;
      history.replaceState(null, "", location.pathname + location.search);
      persistWorkspace();
      status = t("native.workspaceRestored");
    } catch (error) {
      status = error instanceof Error ? error.message : t("native.roomCloseFailed");
    } finally { roomBusy = false; }
  }

  async function copyRoomLink() {
    try { await navigator.clipboard.writeText(roomLink); status = t("native.roomLinkCopied"); }
    catch { status = t("native.copyRoomManually"); }
  }

  async function shareSnapshot() {
    if (!ready || snapshotBusy || roomBusy || (roomLink && !roomReady)) return;
    snapshotBusy = true;
    try {
      const { publishEncryptedSnapshot } = await import("./native/shareSnapshot");
      snapshotLink = await publishEncryptedSnapshot(committedScene);
      status = t("native.snapshotCreated");
    } catch (error) {
      status = error instanceof Error ? error.message : t("native.snapshotFailed");
    } finally { snapshotBusy = false; }
  }

  async function importSnapshot() {
    if (!ready || room || roomBusy || snapshotBusy || fileBusy) return;
    if (committedScene.elements.some(isNonDeletedElement) && !confirm(t("native.replaceWithSnapshot"))) return;
    snapshotBusy = true;
    const before = committedScene;
    try {
      const { openEncryptedSnapshot } = await import("./native/shareSnapshot");
      const next = await openEncryptedSnapshot(snapshotInput);
      // Do not replace edits made while the network request was pending.
      if (room || roomBusy || committedScene !== before || scene !== committedScene) throw new Error(t("native.snapshotChanged"));
      scene = committedScene = next;
      activeFileHandle = null;
      documentEpoch++;
      persistWorkspace();
      status = t("native.snapshotOpened");
    } catch (error) {
      status = error instanceof Error ? error.message : t("native.snapshotOpenFailed");
    } finally { snapshotBusy = false; }
  }

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function saveFile(name?: string, saveAs = false) {
    if (fileBusy || roomBusy || !ready || (roomLink && !roomReady)) return;
    const snapshot = committedScene;
    const epoch = documentEpoch;
    // A room must never overwrite the private workspace's active document.
    const handle = saveAs || room ? null : activeFileHandle;
    const type = getFileHandleType(handle);
    const filename = typeof name === "string" && name.trim()
      ? name.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").replace(/\.(excalidraw|json|png|svg)$/i, "")
      : "drawing";
    fileBusy = true;
    try {
      let saved: FileSystemFileHandle | null | undefined;
      if (handle && (type === "png" || type === "svg")) {
        const defaults = getDefaultAppState();
        const appState = {
          ...defaults,
          theme,
          viewBackgroundColor: typeof snapshot.appState.viewBackgroundColor === "string" ? snapshot.appState.viewBackgroundColor : defaults.viewBackgroundColor,
          exportBackground: snapshot.appState.exportBackground !== false,
          exportWithDarkMode: snapshot.appState.exportWithDarkMode === true,
          exportScale: typeof snapshot.appState.exportScale === "number" && snapshot.appState.exportScale > 0 && snapshot.appState.exportScale <= 3 ? snapshot.appState.exportScale : defaults.exportScale,
        } as AppState;
        saved = (await resaveAsImageWithScene({ elements: snapshot.elements, appState, files: snapshot.files as BinaryFiles }, handle, filename)).fileHandle;
      } else {
        // Preserve the imported scene envelope and extension fields, unlike
        // constructing a new export-only JSON document on every save.
        saved = await fileSave(new Blob([serializeScene(snapshot)], { type: "application/vnd.excalidraw+json" }), {
          name: filename, extension: type === "json" ? "json" : "excalidraw",
          description: "Excalidraw file", fileHandle: handle,
        });
      }
      if (!room && epoch === documentEpoch) activeFileHandle = saved && getFileHandleType(saved) ? saved : null;
      status = snapshot === committedScene ? t("toast.fileSaved") : t("native.snapshotSaved");
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) status = error instanceof Error ? error.message : t("native.saveFailed");
    } finally { fileBusy = false; }
  }

  /**
   * Export from the original Excalidraw renderer, not the native Svelte
   * canvas. Import the export implementation on demand and never mount the
   * React editor. Its image/font/clip/layout path remains authoritative.
   */
  async function exportImage(format: "png" | "svg") {
    if (exportingImage) {
      return;
    }
    exportingImage = true;
    status = "";
    try {
      const { exportScene } = await import("@excalidraw/excalidraw/headless");
      const bg = typeof committedScene.appState.viewBackgroundColor === "string"
        ? committedScene.appState.viewBackgroundColor
        : "#ffffff";
      const data: ExportSceneData = {
        elements: committedScene.elements.filter(isNonDeletedElement),
        appState: { viewBackgroundColor: bg } as ExportSceneData["appState"],
        files: committedScene.files as unknown as BinaryFiles,
      };
      if (format === "png") {
        const blob = await exportScene({
          type: "png",
          data,
          config: {
            canvasBackgroundColor: bg,
            theme,
            scale: 2,
            embedScene: true,
          },
        });
        downloadBlob(blob, "drawing.png");
      } else {
        const svg = await exportScene({
          type: "svg",
          data,
          config: {
            canvasBackgroundColor: bg,
            theme,
            embedScene: true,
          },
        });
        downloadBlob(
          new Blob([new XMLSerializer().serializeToString(svg)], {
            type: "image/svg+xml;charset=utf-8",
          }),
          "drawing.svg",
        );
      }
      status = t("native.exportComplete", { format: format.toUpperCase() });
    } catch (error) {
      status = error instanceof Error ? error.message : t("native.exportFailed");
    } finally {
      exportingImage = false;
    }
  }

  function replaceImportedDocument(imported: SceneFile, file: File, before: SceneFile, epoch: number): boolean {
    if (!ready || room || roomBusy || epoch !== documentEpoch || committedScene !== before || scene !== committedScene) return false;
    scene = committedScene = imported;
    activeFileHandle = file.handle && getFileHandleType(file.handle) ? file.handle : null;
    persistWorkspace();
    documentEpoch++;
    status = t("native.fileOpened", { name: file.name });
    return true;
  }

  async function openFile() {
    if (!ready || room || roomBusy || fileBusy || snapshotBusy) return;
    const before = committedScene;
    const epoch = documentEpoch;
    fileBusy = true;
    try {
      // The original picker includes its native handle and a legacy
      // browser input fallback. The parser retains imported extensions.
      const file = await fileOpen({ description: "Excalidraw files" });
      const mime = /\.png$/i.test(file.name) ? "image/png"
        : /\.svg$/i.test(file.name) ? "image/svg+xml" : file.type;
      const blob = mime === file.type ? file : new Blob([file], { type: mime });
      const imported = parseScene(await parseFileContents(blob));
      if (!replaceImportedDocument(imported, file, before, epoch)) {
        throw new Error(t("native.importChanged"));
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) status = error instanceof Error ? error.message : t("native.importFailed");
    } finally { fileBusy = false; }
  }

</script>

<div class="app-shell" data-native-theme={theme}>
  <header class="toolbar">
    <div class="identity">
      <strong>Excalidraw <span class="subtitle">/ Svelte 5</span></strong>
      <span class="indicator">
        {mode === "native" ? t("native.nativeEditor") : t("native.compatibilityEditor")}
      </span>
    </div>

    <div class="actions">
      <select aria-label={t("buttons.selectLanguage")} value={langCode} onchange={(event) => void chooseLanguage(event.currentTarget.value)}>
        {#each languages as language (language.code)}
          <option value={language.code}>{language.label}</option>
        {/each}
      </select>
      <button disabled={!ready || !!roomLink || roomBusy || fileBusy} onclick={() => void openFile()}>{t("buttons.load")}</button>
      {#if activeFileHandle && !roomLink}
        <button disabled={!ready || roomBusy || fileBusy} onclick={() => void saveFile()}>{t("buttons.save")} · {activeFileHandle.name}</button>
      {/if}
      <button disabled={!ready || fileBusy || (!!roomLink && !roomReady)} onclick={() => void saveFile(undefined, true)}>{t("buttons.saveAs")}</button>
      <button disabled={exportingImage} onclick={() => void exportImage("png")} title={t("buttons.exportImage")}>
        PNG
      </button>
      <button disabled={exportingImage} onclick={() => void exportImage("svg")} title={t("buttons.exportImage")}>
        SVG
      </button>
      <button onclick={toggleTheme}>
        {theme === "light" ? t("buttons.darkMode") : t("buttons.lightMode")}
      </button>
      <button disabled={!ready || mode !== "native"} aria-expanded={shareOpen} aria-controls={shareOpen ? "native-share-panel" : undefined} onclick={() => shareOpen = !shareOpen}>{t("labels.liveCollaboration")}</button>
      {#if hasFullEditor}
      <div class="mode-buttons" role="group" aria-label={t("native.editorChoice")}>
        <button
          class:chosen={mode === "native"}
          aria-pressed={mode === "native"}
          onclick={() => switchMode("native")}
        >
          Svelte
        </button>
        <button
          disabled={!!roomLink || roomBusy}
          class:chosen={mode === "full"}
          aria-pressed={mode === "full"}
          onclick={() => switchMode("full")}
        >
          {t("native.fullEditor")}
        </button>
      </div>
      {/if}
    </div>
  </header>

  {#if shareOpen}
    <section id="native-share-panel" class="share-panel" aria-label={t("labels.liveCollaboration")}>
      {#if roomLink}
        <p role="status">{t("native.roomSummary", { state: t(roomState === "active" ? "native.connected" : roomState === "connecting" ? "native.connecting" : "native.disconnected"), count: roomPresence.length + 1 })}</p>
        {#if roomPresence.length}
          <ul aria-label={t("labels.collaborators")}>
            {#each roomPresence as member (member.socketId)}
              <li>{member.username || t("native.participant")} — {member.userState === "active" ? t("native.active") : member.userState === "idle" ? t("native.idle") : member.userState === "away" ? t("native.away") : t("native.unknownPresence")}
                <button disabled={roomState !== "active"} aria-pressed={followedId === member.socketId} onclick={() => room?.follow(followedId === member.socketId ? null : member.socketId)}>{followedId === member.socketId ? t("native.unfollow") : t("native.follow")}</button>
              </li>
            {/each}
          </ul>
        {/if}
        <label>{t("native.roomKeyLink")} <input readonly value={roomLink} /></label>
        <button onclick={copyRoomLink}>{t("buttons.copyLink")}</button>
        <button disabled={roomBusy} onclick={() => void leaveRoom()}>{t("native.leaveAndSave")}</button>
        <button disabled={roomBusy} onclick={() => void leaveRoom(true)}>{t("native.leaveWithoutSave")}</button>
      {:else}
        <p>{t("native.roomIntro")}</p>
        <label>{t("labels.yourName")} <input bind:value={username} placeholder={t("native.participant")} maxlength="64" /></label>
        <button disabled={roomBusy || !ready} onclick={() => void startRoom(true)}>{t("buttons.createNewRoom")}</button>
        <label>{t("native.roomLink")} <input bind:value={joinLink} placeholder="https://…/#room=…" /></label>
        <button disabled={roomBusy || !ready || !joinLink.trim()} onclick={() => void startRoom(false)}>{t("native.joinRoom")}</button>
      {/if}
      <button disabled={snapshotBusy || !ready || (!!roomLink && !roomReady)} onclick={() => void shareSnapshot()}>{t("native.createSnapshot")}</button>
      {#if snapshotLink}<label>{t("native.encryptedLink")} <input readonly value={snapshotLink} /></label>{/if}
      {#if !roomLink}
        <label>{t("native.openSnapshot")} <input bind:value={snapshotInput} placeholder="https://…/#json=…" /></label>
        <button disabled={snapshotBusy || !snapshotInput.trim() || !ready} onclick={() => void importSnapshot()}>{t("native.openSnapshot")}</button>
      {/if}
    </section>
  {/if}

  <main class="canvas-container" inert={!!roomLink && roomBusy}>
    {#if !ready}
      <p class="loading">{t("labels.loadingScene")}</p>
    {:else if roomLink && !roomReady}
      <p class="loading">{t("native.loadingRoom")}</p>
    {:else if !hasFullEditor || mode === "native"}
      {#key roomLink}
      <NativeEditor
        {scene}
        {theme}
        {documentEpoch}
        {interactionEpoch}
        committedDocument={committedScene}
        collaborative={!!roomLink}
        compatibilityEditorAvailable={hasFullEditor && !roomLink}
        onChange={sceneChanged}
        onCommit={sceneCommitted}
        onThemeChange={(next) => { theme = next; persistWorkspace(); }}
        onSaveDocument={(name, saveAs) => { if (ready && (!roomLink || roomReady) && !roomBusy) void saveFile(name, saveAs); }}
        onOpenDocument={() => { if (ready && !roomLink && !roomBusy) void openFile(); }}
        onImportDocument={(imported, file, before, epoch) => !fileBusy && !snapshotBusy &&
          replaceImportedDocument(imported, file, before, epoch)}
        {library}
        onLibraryChange={libraryChanged}
        {roomCursors}
        {followedId}
        {followedViewport}
        onUnfollow={() => room?.follow(null)}
        onViewportChange={(bounds) => room?.viewportChanged(bounds)}
        onRoomCursor={(pointer, button, selected) => room?.cursor(pointer, button, selected)}
      />
      {/key}
    {:else if FullEditor}
      {#key documentEpoch}
        <FullEditor
          {theme}
          {langCode}
          initialScene={scene}
          onSceneChange={fullSceneChanged}
        />
      {/key}
    {:else}
      <p class="loading">{t("native.loadingCompatibility")}</p>
    {/if}
  </main>

  {#if status || storageStatus}
    <p class="status" role="status">{[status, storageStatus].filter(Boolean).join(" · ")}</p>
  {/if}
</div>

<style>
  .share-panel { display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:8px 12px; border-bottom:1px solid var(--native-border); background:var(--native-surface); max-height:36dvh; overflow:auto; flex:0 0 auto; }
  .share-panel p { margin:0; flex-basis:100%; font-size:13px; }
  .share-panel label { display:flex; gap:6px; align-items:center; font-size:12px; }
  .share-panel input { min-width:160px; max-width:100%; padding:5px 7px; }
  .share-panel button { border:1px solid var(--native-border); background:var(--native-surface); color:inherit; border-radius:6px; padding:6px 9px; cursor:pointer; }
  .share-panel button:disabled { opacity:.5; cursor:default; }
</style>
