# Svelte 5 editor host (migration draft)

A native Svelte canvas uses the original Excalidraw static renderer and
framework-independent core session. The old React editor is available as
a lazy compatibility fallback outside live rooms.

## Development

From the monorepo root:

```sh
yarn install
yarn start:svelte
```

Open http://localhost:3007. Production candidate build: `yarn build:svelte`,
then `yarn preview:svelte`. The original production app is not switched.

For a **native-only candidate**, run from the monorepo root:

```sh
yarn build:svelte:native
yarn preview:svelte
```

This variant excludes the React compatibility editor from the module graph.
The command rebuilds common/element/headless packages with strict esbuild
provenance checks, then checks every emitted native-only Vite chunk including
lazy features. The default build still supports the lazy compatibility editor.
The native-only command is an acceptance gate, not evidence that parity or
runtime independence has already been verified.

## Implemented code paths

- Original scene/AppState, native selection and transforms, groups, frames,
  straight and elbow arrows, reciprocal captions, freehand, lasso/laser/eraser,
  document styles and typography, crop/reset and layer/layout commands.
- Original static rendering, file import/export (JSON plus embedded PNG/SVG
  scene data), supported-graph clipboard interoperability, raster and text
  paste/drop, original library import/export/merge and native library panel.
- Commit-only local IndexedDB storage for scene, library and theme with
  cross-tab revision guard, and PWA offline-shell configuration.
- Encrypted live room creation/joining and snapshot links through the original
  Excalidraw backend, encrypted Firebase files/scenes, room cursors and
  original reconciliation. The local drawing stays separate when joining.
  Existing root `VITE_APP_WS_SERVER_URL`, `VITE_APP_FIREBASE_CONFIG`,
  `VITE_APP_BACKEND_V2_GET_URL` and `VITE_APP_BACKEND_V2_POST_URL` configure
  those services; without configuration, sharing reports an error.
- Two-finger pan/pinch, wheel and keyboard interactions.

## Limits

This is an unverified migration candidate, not full production parity.
Complex/unsupported imported graphs are still conservatively restricted,
SVG image editing and embedded content are incomplete, and the original
interactive canvas/action system has not been fully migrated. Collaborative
remote edits reset snapshot history; follow/idle presence and full
collaborative undo remain outstanding. Full localization, accessibility,
PWA install/share-target/file-handler parity, production data migration and
removal of transitive React dependencies are not complete. The original
React fallback remains intentionally available.

## Verification (deferred)

No new build, typecheck or tests have been executed in this migration batch.
When verification resumes:

```sh
yarn build:packages
yarn --cwd examples/with-svelte typecheck
yarn --cwd examples/with-svelte test
yarn --cwd examples/with-svelte build
```

Verify native/React scene and clipboard round trips, renderer and gesture
parity, two-client collaboration/reconnect/images/history, local data and
offline behavior before enabling production use.
