# Svelte 5 migration strategy

## Current implementation (draft, verification deferred)

The Svelte host at `examples/with-svelte` now integrates the original
Excalidraw Scene, typed AppState, geometry, binding, text, history, static
renderer, file formats, library merging, encryption, room reconciliation,
Firebase scene/file storage and backend snapshot sharing. This is a migration
of domain operations, not a second geometry engine. The original React editor
and production entry point are preserved until parity is established.

| Area | Implemented | Remaining / not verified |
| --- | --- | --- |
| Shared core | Persistent controller/session; drag/resize/group/delete/order/layout/duplicate/style/typography/caption/crop document commands | Specialized binding/linear/frame adapters and original React action integration |
| Rendering | Original static renderer, core caches, frame clipping, text and raster rendering | Native interactive overlay, all embedded/SVG image and uncommon element editing, visual parity |
| Editing | Shapes, groups, arrows, captions, frames, eraser/lasso/laser, native clipboard, library, touch pinch | Full selection/keyboard/stylus/tool behavior, arbitrary imported graph editing |
| Files | JSON and embedded PNG/SVG scene import, PNG/SVG export, original clipboard interoperability for supported graphs | Legacy/malformed documents and cross-editor round-trip acceptance |
| History | Existing ElementsDelta replay, snapshot fallback, monotonic room revisions and tombstones | Original granular collaboration-aware history; peer scene edits currently reset local history |
| App | IndexedDB workspace, native library panel, offline shell/PWA configuration | Production local-data migration, install/file handler/share-target parity, localization/accessibility, production deployment |
| Collaboration | Original encrypted socket wire protocol, room scene reconciliation, Firebase persistence, file manager, room URLs, participant cursors, snapshot backend | Remote history rebase, follow/idle/viewport presence, reconnect and large-file verification, two-client parity |
| React removal | Headless package entry and original renderer/data operations without mounting React editor | Remove all transitive React runtime and fallback dependencies only after parity; original production app remains React |

## Architecture

- `packages/element/src/EditorController.ts` and `EditorSession.ts`: framework-independent scene, AppState and document command boundary.
- `packages/excalidraw/headless.ts`: headless export surface for the existing rendering, restoration, viewport, library, serialization and collaboration functions. It is not yet a guarantee of zero transitive React imports.
- `packages/excalidraw/data/collaboration.ts`: shared original room formats, encryption wrappers and reconciliation.
- `excalidraw-app/data/firebase.ts`, `FileManager.ts`, `storageConstants.ts` and `data/index.ts`: shared original encrypted backend services; the React application continues using them.
- `examples/with-svelte/src/native/room.ts`: Svelte room lifecycle adapter, private workspace isolation, commit-only publishing and version/tombstone handling.
- `examples/with-svelte/src/native/workspaceStorage.ts`: isolated IndexedDB workspace with revision protection.
- `examples/with-svelte/src/ExcalidrawEditor.svelte`: lazy React compatibility fallback.

See [SVELTE_CORE_REUSE_AUDIT.md](./SVELTE_CORE_REUSE_AUDIT.md) for the detailed reuse inventory.

## Run and build

From the repository root, after dependency installation:

```sh
yarn start:svelte
yarn build:svelte
yarn preview:svelte
```

The Svelte Vite config reads the existing root backend environment variables.
No new backend or encryption algorithm is required. Existing production
`yarn start` and `yarn build` still target React.

## Acceptance requirements

Full build, typecheck, unit/browser/visual parity, interoperability between
native and React peers, offline reload, cross-tab persistence, security and
data preservation must be verified before switching production or deleting
React. The user explicitly deferred running tests and builds; no claim that
this draft passes any of these checks is made.
