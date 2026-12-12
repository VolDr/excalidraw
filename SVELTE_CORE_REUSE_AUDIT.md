# Svelte migration: Excalidraw core reuse audit

## Empty bound-caption WYSIWYG seed — 2026-12-12

- New bound-caption editing uses the same original caption layout in an isolated empty draft before the first character, including arrow/sticky/rotated-container position. Empty drafts remain outside the durable scene and history; the existing submit path still deletes/ignores empty text. Initial caret positioning invokes the shared viewport-following routine after focus.
- Added source-level empty-caption regression coverage. Browser/build/typecheck acceptance not executed.

## Original embeddable URL paste — 2026-12-12

- Extracted the original provider recognition and intrinsic embed construction, used by both hosts. Native pastes supported URLs/recognized snippets horizontally, with original grid, intrinsic dimensions and current styles, as one history entry. Existing native HTTPS/allowlist and explicit activation restrictions are preserved; mixed prose remains text.
- Added source-level provider and geometry coverage. Passive embed rendering, original iframe overlay parity and browser/build/typecheck acceptance remain open.

## Spreadsheet and Mermaid paste — 2026-12-12

- Native paste now uses the original spreadsheet parser, chart renderers and SVG previews with a Svelte chart-choice modal (bar/line/radar/plain text, original color-seed reshuffle). Chart insertion uses the original centered placement path. Mermaid clipboard parsing/conversion is shared with React and retains the original text fallback. Programmatic clipboard skeletons use the original converter.
- Added source-level parser/geometry regression coverage. Full Mermaid dialog, embed-URL paste and browser/build/typecheck acceptance remain open. The Mermaid lazy dependency must pass the strict native-only graph audit.

## Shared clipboard text, SVG and mixed content — 2026-12-12

- Extracted the original multiline pasted-text layout, SVG-code recognition and mixed-content resolution from AppClipboard. Both hosts invoke the original functions. Native paste uses original event parsing, normal/Shift plain-paste mode, cursor/viewport placement, original text wrapping and frame insertion. Native-only side-panel relayout, spreadsheet/chart and Mermaid/embeddable URL dispatch still remain.
- Added source-level fixtures for SVG detection, mixed text and multiline/plain paste. Runtime checks not executed.

## Original scene and library file drops — 2026-12-12

- Drop now uses original MIME normalization and embedded PNG/SVG scene decoding before image insertion. Ordinary images fall through using the original EncodingError behavior; scene JSON and libraries use the existing import/merge paths. Shift-drop inserts restored scene elements at the cursor with original placement and retained seeds/order. Ordinary document replacement shares the same stale-document guard and persistence path as the file picker; room replacement is still blocked.
- Added source-level dropped-file classification and browser scene-drop fixture. Test/build/typecheck/browser checks not run.

## Original paste/library positioning — 2026-12-12

- Extracted AppDuplicate's original duplicate-at-scene-coordinates operation, including grid placement, fresh IDs and groups, fractional indices and frame adoption. Both React and live native Svelte invoke it. Native paste and library insertion restore source elements and redraw bound captions using original core; matching embedded file IDs are retained and only genuine collisions remapped. Legacy numeric-offset clipboard helper remains for existing compatibility consumers, not the live tool.
- Repeated paste now targets the same cursor as the original editor instead of the native-only 24-unit cascade. Updated browser fixture to assert this behavior and added source-level placement/file identity coverage. Tests/build/typecheck/browser checks not run.

## Original multi-image placement — 2026-12-12

- Native image picker, paste and drop now accept multiple files. Use the original MIME normalization, image preparation, placeholder style and positionElementsOnGrid, with one document/selection/history commit. Both hosts share the original placeholder constructor. Successful files can be inserted if another file fails, and stale asynchronous imports cannot affect a replaced scene/interaction epoch.
- Added source-level grid, deduplication, style and undo/redo fixture. Native file/scene drops and mixed-content clipboard still have separate remaining acceptance. Tests/build/typecheck/browser checks not run.

## Shared image ingestion and SVG support — 2026-12-12

- Extracted the original React image preparation and viewport sizing, including SVG normalization, original supported MIME types, file digest before compression, existing-file reuse, original size policy and natural dimensions. Both hosts invoke the same implementation. Native file picker, drop and clipboard now use it rather than the separate FileReader/UUID/12 MB path. Imported SVG data is normalized through the original helper when decoding as an image; remote URLs remain rejected.
- Added source-level fixtures for SVG admission, mismatched MIME rejection, original insertion sizing and file-ID deduplication. No browser/build/typecheck/test execution in this session. Native multi-file placement and SVG-text clipboard parity still require acceptance.

## Selection rotation center parity — 2026-12-11

- Native session now obtains the rotation center exactly as original initialPointerDownState does. Removed the nonzero-area eligibility restriction for rotation (retained for resizing); horizontal and vertical collinear selections can reach the original rotation solver. Added comparison fixtures against the original controller. Runtime validation pending.

## Shared selection transform handle admission — 2026-12-11

- Extracted the original AppSelectionTool.getTransformHandleAt into the element package. Both React and live native Svelte now call it for single and multi-selection, including mobile/linear/point-hover/link-selector exclusions. Removed the separate Svelte selection bounds and handle-admission branch; crop handles retain their original dedicated handling. Existing native mutation transaction eligibility is retained.
- Added source-level handle-admission regression coverage. Tests/build/typecheck/browser acceptance not executed.

## Shared frame resize gesture lifecycle — 2026-12-11

- Extracted the existing React selection-tool frame highlighting and pointer-up frame membership handlers into the original element package, and call them from both hosts. Live Svelte single/group/frame transforms now use one geometry-preview path, highlight proposed children, and finalize membership only on pointer-up in the existing document transaction. The old specialized frame resize adapter remains for compatibility consumers, not the live tool.
- Native resize/rotation state and deliberate Alt-resize threshold now follow the original handler. Transient highlights and flags clear on cancellation/release; membership changes share the transform's history entry. Existing transaction protections can still reject malformed or protected membership changes; validated geometry is retained in that case.
- Added source-level regression coverage for deferred membership, highlights, immutability and undo/redo. Tests/build/typecheck/browser acceptance not executed.

## Shared selection resize modifier policy — 2026-12-11

- Moved the existing React selection-tool image/sticky-note aspect-ratio policy into the element package without altering the rule. React and Svelte invoke the same function for single and mixed selection transforms. Images and sticky-note corners preserve aspect by default, Shift frees them; note edges and other selections retain the original behavior. No geometry algorithm replaced.
- Added source-level modifier and image geometry regression fixtures. Tests, build and typecheck are not executed in this session.

## Ordinary midpoint drag and frame resize modifiers — 2026-12-11

- The native selection tool now starts ordinary line/arrow midpoint dragging without entering vertex-editing mode. It uses the original zoom-scaled drag threshold, original graph insertion, and existing core vertex movement; a click alone does not insert a point. Repeated previews reuse one inserted baseline, and the existing gesture cancellation/history lifecycle owns the complete edit. Point-editing and elbow paths retain their existing handling.
- Single-frame and magic-frame resize now forward the same aspect-ratio and center-resize modifiers as other transforms, along with current editor state to the original frame membership reconciliation. No new geometry solver.
- Midpoint hit testing delegates to the original editor's visibility and hover rules. Binding feedback uses the insertion baseline's vertex count, so a newly inserted interior vertex cannot be mistaken for the original final endpoint.
- Added source-level regression fixtures for threshold admission, repeated midpoint previews, endpoint preservation, locked/invalid paths, original midpoint visibility, and original constrained/centered frame geometry. Runtime/build/typecheck/browser acceptance has not been executed.

## Complex binding and transformation continuation — 2026-12-10

Source changes on the migration branch:
- Shared arrow stacking preserves complete contiguous group/caption blocks and frame scope; the native session validates the resulting permutation.
- Frame resizing reconciles complete group and caption membership with the original frame algorithms, including side handles and selected frames in mixed transformations.
- Endpoint deletion, duplication and keyboard movement share the original binding and polygon closure logic. Removed the native 128-vertex draft limit.
- Existing-text caption binding transfers incoming arrows to the bindable owner and preserves group/frame scope; malformed and locked graphs are rejected.
- The native editor now uses the original interactive renderer, device-specific transform hit-tests, and resize grab offsets instead of separate selection-marker drawing. Magic frames use the same resize path.
- Added regression fixtures; full unit, build, typecheck, browser, collaboration and offline acceptance remain **unverified**. The production React entry remains untouched. CI configuration includes core typechecking, but no workflow run is reported for the current branch; local GitHub DNS access is unavailable in the execution environment.


## Mixed frame selection and descendant drag — 2026-12-10

- Original shared drag now expands the full live frame ownership closure before resolving attached elbow movement. Imported nested frame descendants move once; selected ordinary shapes and frames can coexist, and doubly anchored elbows remain attached when their external anchors do not move.
- Frame drop uses the shared logical selection resolver. Frame roots, groups containing frames and their descendants are excluded from reparenting, while independent selected siblings retain normal transfer behavior. Original frame hit-testing now honors excluded frame IDs. No new nested-frame authoring is introduced, matching the original editor's policy.
- Added source-level mixed-frame transfer and nested imported frame drag fixtures. Tests/build/runtime not executed.

## Complex selection action parity — 2026-12-10

- Native UI group/ungroup, z-order, alignment/distribution and property commands now resolve complete logical roots in the actual group-editing scope rather than legacy independent-shape/closed-graph whitelists. Original action predicates and atomic adoption remain authoritative; locked and partial selected groups are rejected. The original alignment buckets allow subgroups inside a single selected group. Typography exposes eligible reciprocal captions and rotated/fixed-width standalone text. Legacy standalone adapter exports remain for older consumers/tests, not these UI command paths.
- Added source-level scope, selection and typography fixtures. Runtime acceptance not executed.

## Complex arrow caption dragging — 2026-12-10

- Selected ordinary and orthogonal arrow labels now use the original `LinearElementEditor.handleBoundTextDragging` inside the shared document preview transaction. The arrow geometry and bindings remain unchanged; only the reciprocal label's path position moves. Existing vertex, focus and segment handles retain precedence, and foreground hits block the label grab. Cancellation and undo/redo use the existing gesture transaction lifecycle.
- Added source-level regression coverage for caption-only mutation and undo/redo. Tests and runtime acceptance not executed.

## Live bound text preview and commit — 2026-12-10

- Caption edits now stage the original shared document caption transaction. The original static renderer sees the staged box/sticky-note/arrow geometry and suppresses only the edited label; the textarea uses the original accurate label position, typography, color and rotation. Commit adopts the exact staged graph when the source and value remain current. Empty previews retain the old edit anchor until submission.
- Existing arrow-endpoint text similarly stages the original bound-arrow update while typing. The source document, undo stack, and room publication remain unchanged until submit. Caption staging restores the original WYSIWYG container-height cache after each isolated transaction.
- Added source-level preview/growth/deletion/cache-isolation fixtures. Full runtime/browser verification and new empty caption placement before the first character remain open. No tests, builds or CI executed.

## Shared WYSIWYG caret geometry and viewport following — 2026-12-10

- Extracted the original browser bidi line measurements, visual-line offset mapping and rotated caret geometry into a framework-independent shared module. React retains its original caret behavior; Svelte text-tool and double-click edits now position the caret at the clicked scene coordinate using the same functions.
- Native standalone text follows an out-of-view caret by moving the original viewport and avoids the floating stats panel. Input normalization preserves UTF-16 selection offsets when pasted tabs expand; composing IME input is not rewritten. Added pure normalization and camera delta fixtures. Bound-caption caret following and original native-browser paste special cases remain open.
- No repository tests, builds, typecheck or CI executed. Browser selection, bidi and mobile keyboard acceptance remain required.

## Click and drag text creation, shared viewport wrapping — 2026-12-10

- Native text-tool pointer-down now starts an isolated draft. Pointer-up opens editing; a horizontal drag uses original `dragNewTextElement` for free or endpoint-bound fixed-width text, including original minimum width, zoom threshold and anchored growth. Cancel/pinch promotion leaves the source untouched.
- Both React and Svelte use the shared original viewport width-cap calculation. Svelte previews and commits free, endpoint and existing standalone text through original `refreshTextDimensions` with that cap. Native toolbars sit outside the canvas; the native cap uses the canvas width and original padding. Exact side-panel caret following and latching the auto-wrap threshold within a typing session remain open.
- Added source-level fixtures for both drag directions, fixed width, grid origin and viewport wrap. No repository tests, builds or CI executed.

## Arrow endpoint text editing and deletion — 2026-12-10

- Standalone endpoint text now accepts valid reciprocal arrow references. Text layout uses the original rotation-aware dimensions; the same isolated Scene transaction calls original `updateBoundElements` to reconcile attached arrows and their captions. It rejects locked, orphaned or ambiguous links, unauthorized changes, broken graph transitions and changed binding identities.
- Empty text submission uses the original core reciprocal-binding deletion path rather than merely setting the tombstone flag. Newly bound endpoint text can be reopened through native text-tool, double-click and Enter interaction. Endpoint drafts validate revisions against the actual source before core fractional-index normalization; committed payloads detach Svelte reactive proxies.
- Regression fixtures cover endpoint text creation/edit/delete, source preservation and locked arrow protection. No repository tests, builds or CI executed. Live arrow reroute during typing and drag sizing/hover remain incomplete.

## Arrow endpoint text creation — 2026-12-10

- The Svelte text tool now recognizes a free arrow endpoint using the original endpoint hit scan and placement solver. Ctrl/Cmd binding-disable and occluding foreground elements retain precedence. New endpoint text uses the original alignment and fixed-point anchor, with source-only preview and a single atomic insertion/binding transaction on submit.
- Original Scene insertion/frame ordering and `bindBindingElementToFixedPoint` own reciprocal orbit binding. The commit rejects stale endpoint revisions, malformed geometry and any change to the original arrow's world-space vertices. Empty submissions do not create an object. Existing independent text can also be opened with the text tool rather than always creating another text element.
- Added source-level regression fixtures for placement, reciprocal references, source immutability, occlusion, disabled binding and stale drafts. Existing endpoint-bound text resizing/editing, endpoint hover and drag sizing still need parity; no repository tests or build executed.

## Shared text commands and input lifecycle — 2026-12-10

- Extracted multiline indentation/outdent from the React WYSIWYG into a pure shared helper used by React and Svelte, including exact selection offsets for partially indented lines. Native Tab, Shift+Tab and Ctrl/Cmd+brackets now edit the text instead of leaving the editor.
- Svelte keyboard submission follows the original Escape and Ctrl/Cmd+Enter behavior, protects active IME candidate selection, handles Ctrl/Cmd+S and uses automatic text direction. Existing and bound text preserve intentional trailing whitespace; whitespace-only submissions remain deletion/no-op requests. Stale asynchronous focus is guarded.
- Added shared indentation regression tests. This is source-level behavior; the full DOM caret-following/viewport wrapping and browser acceptance remain open. No repository tests, builds or CI were executed.

## Browser acceptance harness alignment — 2026-12-10

- Updated the browser smoke to select its locale explicitly, drive the current original file-picker fallback and Save As actions, and validate canonical Excalidraw clipboard data. Undo assertions distinguish document content/order from regenerated revision/index metadata and tombstones.
- Added browser interaction cases for rotated standalone text editing/undo and explicitly activated framed embeds, including iframe persistence during pan and keyboard close. The embed provider is locally stubbed; no remote provider availability or credential access is tested.
- Native-only smoke can assert the compatibility switch is absent via `SVELTE_SMOKE_NATIVE_ONLY=1`. No browser execution, typecheck, build or CI was performed. The native file-system picker and older geometry smoke assertions still require runtime acceptance.

## Rotation-aware standalone text editing — 2026-12-10

- Native standalone text preview and commit now call original `refreshTextDimensions`, the same wrapped-text and rotation-aware alignment solver used by React's AppText. Removed the native hand-written anchor formula. Existing standalone text can be edited after rotation by double-click or Enter, and the live overlay tracks the original core layout and rotation origin.
- Source snapshots remain immutable; editing one independent text commits one revision, unchanged input is a no-op, and the existing group selection scope is retained. Deleted, ambiguous, malformed, locked or externally bound text is rejected; bound-caption edits retain their separate shared path. Existing arrow-endpoint text requires a binding-aware transaction and is not included.
- Added source-level regression fixtures for rotated anchors, matching core preview/commit, no-ops, duplicate/deleted and external-reference guards. No tests, builds, typecheck or CI executed. Full WYSIWYG caret, IME, viewport wrapping and browser acceptance remain open.

## Framed embed interaction and keyboard ownership — 2026-12-10

- Double-click activation now uses validated frame ownership and respects the active group selection scope. Enter opens an eligible selected embed or its link editor; focused DOM buttons retain normal Space/Enter behavior instead of triggering canvas gestures.
- Active content is resolved against a unique current element ID and the explicitly activated link. Deleted, replaced, ambiguous or invalid targets revoke activation; restoring the old element through undo or room updates does not automatically reopen it.
- Navigation keeps an explicitly activated iframe mounted during canvas panning, with pointer interaction disabled for the duration of the pan, avoiding unnecessary provider reloads. No change to the URL allowlist, sandbox permissions or explicit activation requirement.
- Added regression fixtures for current-target resolution, frame loss, duplicate IDs, deleted or changed links and malformed geometry. Source implementation only: tests, build, typecheck and CI have not been executed. Full passive embed rendering, original overlay ordering and cross-origin iframe keyboard behavior remain open.

## Bucket eyedropper and keyboard interaction — 2026-12-04

- Native bucket fill now supports a temporary Alt eyedropper: live swatch from the original static canvas (excluding selection/collaborator overlays), actual backing-store pixel coordinates, original RGB/dark-mode color conversion, and color selection through the existing bucket color action. The picking gesture cannot commit a fill. Release of Alt, Escape, blur, cancelled pointers and document replacement discard an unfinished pick; canvas read errors and off-canvas releases do not change color.
- Enter opens eligible existing text/caption editing; Ctrl/Cmd+Enter and Enter on a line enter the existing guarded linear editor. Enter on an eligible frame focuses its native name field. Existing restrictions on rotated standalone text, unsupported imported geometry, elbow point editing and view-only mutation are retained.
- Selection keyboard nudging uses original normal/large translation constants and effective grid step (Shift uses the normal increment on a grid). PageUp/PageDown and Shift variants navigate the viewport vertically/horizontally without document history; they work in view mode and stop following a collaborator. Active editing gestures retain their coordinate baseline.
- These are native host interaction ports using existing core operations. The original React editor is unchanged. Full eyedropper panel/selected-element preview parity, exact frame-label overlay editing, and browser/device acceptance remain open. Tests, build, typecheck and CI were not manually run.

## Shared wheel navigation — 2026-12-04
- Extracted original wheel gesture classification and zoom curve/anchoring from the React host. Both hosts now use shared mouse, trackpad, modifiers and middle-button behavior. Native preference is device-local, not document/room state.
- Native middle-button zoom rebases the active pan anchor without creating document history or losing the original cancel baseline. Camera changes remain blocked during document edits.
- Regression fixtures authored for modifier mapping and anchor stability. Runtime verification and full constrained viewport/pinch acceptance remain pending; no tests/build/typecheck executed.

## Shared viewport culling and static canvas invalidation — 2026-12-04
- Extracted original render-list filtering, edited-text exclusion, viewport culling and highlighted-frame draw-order policies into framework-independent functions. React Renderer and Svelte both use these functions. Full relationship maps remain available for offscreen objects; only visible objects are painted.
- Native static canvas now keys invalidation on the original StaticCanvas state projection (plus grid config, document/images, dimensions and explicit invalidations), rather than all AppState. Native text editing hides the previous canvas text while retaining the original document until commit. Imported geometry that fails culling falls back to the guarded original renderer.
- Added source-level regression fixtures for culling, text exclusion and static-state projection. No tests/build/typecheck/browser benchmarks run; performance improvement is architectural, not yet measured.

## Localized shell and native feedback — 2026-12-04
- Room and snapshot controls, presence, errors, document status messages and remaining common native property/gesture hints now use the original i18n engine. Custom native strings have English/Russian translations and the usual English fallback in other locales. Locale changes do not replace user-entered room names.
- Collaboration disclosure exposes expanded/controls semantics and connection status. Local and room persistence behavior is unchanged.
- This is source-level coverage, not a full translation audit of third-party errors or device acceptance. Tests, build and typecheck remain deferred.

## Native navigation and touch input follow-up — 2026-12-04
- View-only mode now permits pointer panning without activating a mutation tool. Space/primary-button and middle-button temporary pan preserve the selected tool; window blur releases held navigation keys and cancels interrupted gestures.
- Wheel and pinch share original MIN_ZOOM/MAX_ZOOM bounds. Wheel line/page units are normalized; Shift+wheel pans horizontally. Wheel changes cannot invalidate an active editing gesture's coordinate baseline.
- Larger coarse-pointer targets and wrapping controls reduce toolbar overflow. This is source-level work, not device/browser acceptance. No tests or builds executed.

## Native arrowhead controls and localization — 2026-12-04
- All canonical arrowhead variants (including outlines and ER cardinalities) are selectable at both ends of new arrows and valid selected ordinary/elbow arrows through the original property action. Legacy arrowhead values normalize for display; complete-selection and reciprocal graph checks remain.
- Replaced many hardcoded Russian property, alignment, library and accessibility labels with original locale keys. Native-only strings use English/Russian entries and the existing locale fallback. Unsupported-content notices no longer promise a compatibility editor in native-only builds or collaboration.
- This is not a full localization/mobile/visual acceptance result. Remaining custom hints and shell statuses still need porting; runtime tests, builds and typechecks were not executed.

## Focus-point editing and safe binding layer order — 2026-12-04
- Native hover/drag for existing two-point arrow focus handles uses the original core hit test, focus solver, reciprocal cleanup and renderer. The original source is preserved until the gesture commits; cancel/origin return follows existing gesture history.
- A separately validated core ordering stage raises eligible ungrouped, caption-free arrows over their newly bound same-frame target using the original ordering function. Geometry remains accepted if the ordering stage cannot be adopted. Grouped and caption-bearing order cases are intentionally guarded.
- React retains the original focus handler's ordering default. Regression fixtures added; execution, typecheck and browser parity remain pending.

## SVELTE-FINAL-PARITY — native-only build boundary (2026-12-04)

Baseline: `32ef43db205a02c3909c5dfd44eb33d4c7f7a0bc`. Source implementation, build acceptance pending.

- `yarn build:svelte:native` rebuilds all packages under strict framework-boundary checks, then creates a Svelte candidate whose virtual fallback entry contains no React import. Standard `yarn build:svelte` still loads the compatibility editor on demand; the original production React entry is unchanged.
- esbuild metafile inspection detects bundled React/Jotai inputs and external React entry imports in common/element/headless package graphs, including reachable lazy chunks. The Vite guard follows native static and dynamic dependencies, exempting only the explicit fallback edge in the compatibility build. The native-only build audits every emitted chunk and fails on a forbidden dependency.
- Synthetic graph fixtures exercise bundled dependency and lazy-edge detection. The source-only path is not a verified React-free distribution: build, typecheck, browser acceptance and tests were not run in this pass. If the strict build identifies hidden dependencies they must be extracted, not suppressed.

## SVELTE-FINAL-PARITY — shared history calculation and stacks (2026-12-04)

Baseline: `02c58f13e58317feb8d864a4e3efc88ee311db3f`. Source implementation; runtime acceptance remains pending.

- Original Store history and file history now use one generic bounded undo/redo stack policy. Svelte sessions use the same 100-entry cap in both modes; original React History callers retain their existing default capacity and public array interface.
- Both history modes calculate valid element and observed AppState changes through HistoryDelta.calculate/StoreSnapshot and replay via the same original delta policy. File history retains exact-target checks and the lossless malformed-import/metadata fallback; collaborative replay preserves peer state and the room file union instead of restoring old full snapshots.
- Immutable file sessions reuse private metadata/file snapshots across geometry-only edits, while undo/redo returns detached payloads. Legacy mutable-input history remains defensively cloned. Metadata-only file edits remain undoable.
- Regression fixtures cover capacity, metadata-only undo, file payload isolation and prior room peer-edit preservation. Tests, build, typecheck and CI have not been manually executed. The distinct file fallback and peer-preserving replay policies are intentional; complete browser/two-peer history acceptance and point-level state coverage remain open.

## SVELTE-FINAL-PARITY — binding feedback and staged arrow creation (2026-12-04)

Baseline: `08c402d88b193ac6fdb23b748230bc948563ca49`. Source implementation; runtime acceptance remains pending.

- React arrow-tool hover and Svelte use the same read-only core target/occlusion/midpoint resolver. Native uses cached immutable snapshot maps rather than constructing a Scene for idle hover.
- Native ordinary arrow drafts near bindables and elbow drafts use the same guarded insertion/binding transaction as final creation; the renderer previews the staged document, and pointer-up adopts it rather than running a different solver. Ordinary unbound draft geometry remains on the cheap path. Click-built arrows preview their temporary end without committing it.
- Endpoint drag feedback is derived from the accepted transaction, not guessed independently. Both-end drags, binding-disable modifiers and rejected transactions suppress feedback. Midpoint feedback obeys grid and angle modifiers.
- Transient feedback stays out of document/history and is cleared by cancellation, finalization, tool switches and interaction replacement. Original renderer draws the highlight. Exact original focus-point gestures, existing arrow reorder during binding, and browser/runtime parity remain open. No tests, typecheck, build or CI manually executed.

## SVELTE-FINAL-PARITY — edited group frame transfer (2026-12-04)

Baseline: `7c0dea6d5a4fb81e73fe7e0454f801d896eff653`. Source implementation, runtime acceptance pending.

- Both React and Svelte finalize frame transfers through the original shared frame/group membership operation, including extraction from the actively edited group. Complete inner groups retain their ancestry; affected singleton groups dissolve without rewriting unrelated imported groups. Grouped reciprocal captions accompany their owners.
- Native preflight checks complete child groups within the editing scope. Postflight permits only the specific group suffix removal and affected singleton cleanup, preserves identity, geometry, reciprocal relationships and metadata, and rejects changes to locked elements or unauthorized frame ownership.
- Native drop returns the resulting editing scope alongside the document; the gesture's existing history transaction captures scope and selection before/after. Live frame preview is enabled within eligible group-editing scopes.
- Regression coverage authored for nested extraction, retained inner groups, unrelated singleton preservation, partial child rejection and source immutability. Tests, typecheck, build and CI have not been manually executed. Arbitrary malformed/imported and locked graph combinations remain guarded; mixed frame-root selections, exact binding suggestions and full history/storage unification remain open.

## SVELTE-FINAL-PARITY — live frame drop feedback (2026-12-04)

Baseline: `47fa36fd584d583dc2abd1605b2505c057f6a9db`. Source implementation; runtime acceptance remains pending.

- Native complete-selection drag preview and final drop use one frame target resolver, with the original core frame z-order and hit/occlusion policy. The resolver reads the moved snapshot without allocating a second Scene on each pointer move.
- The native host supplies the original transient AppState fields to the existing static and interactive renderers for frame clipping and highlights. Pointer-up clears them before history capture; return to origin, cancellation, touch promotion and document/interaction replacement also clear them.
- Locked frame ownership, invalid selections, frame roots and active group editing remain conservatively guarded. Final graph and protected-element validation is unchanged; feedback is not a guarantee that every imported graph can be committed.
- Regression fixtures cover target agreement, preview immutability, no-op and locked target. Tests, build and typecheck were not executed. Remaining: full editing-group extraction, exact draw-time binding suggestions, history/storage unification, passive embeds and runtime acceptance.

## SVELTE-FINAL-PARITY — framed embeds follow-up (2026-12-04)

Baseline: `a34cb5a1f2a3a6f7f2cde65542cf9d42c9f67a52`. Source changes, runtime verification pending.

- Native embed creation uses the shared original Scene insertion and frame ownership path, with the actual pointer-down position retained through the URL dialog. Editing a valid direct frame child preserves its identity and frame ID.
- Explicitly activated allowlisted embeds inside valid frames use a viewport-aligned DOM clipping container with the original frame corner radius. The inner embed may rotate independently. Frame rendering/clipping toggles, pan and zoom update the container; malformed frame references do not activate. The close control remains accessible outside the clipping container. URL allowlist and iframe sandbox privileges are unchanged.
- Regression fixtures cover creation, edits, clipping flags and malformed membership. Arbitrary nested imported frames, passive embed rendering, exact overlay z-order and browser/device acceptance remain incomplete. React production entry/fallback unchanged. No tests, build, typecheck or CI manually executed.

## SVELTE-FINAL-PARITY — creation, frame ownership and history entry follow-up (2026-12-04)

Baseline: `e72e74e6e2a2a17cf56dfcdb3519c24f4489ec32`. Source implementation
status only; runtime acceptance remains pending.

| Capability | Source status | Details / remaining limits |
| --- | --- | --- |
| Frame target and insertion order | Shared | React and native use original frame z-order/occlusion decision and frame-child insertion helper. Native occlusion considers locked objects; host hit testing remains distinct. |
| New shapes, lines, arrows, freehand, sticky notes, text and raster files | Extended | Guarded original Scene insertion with frame membership; file payload and image insertion committed together. Ordinary arrow creation uses original start/end binding strategy; rejected binding stage retains the inserted unbound arrow. |
| Frame drop of complete selections | Shared | Both hosts delegate complete selection membership finalization to original add/remove/frame-overlap operations. Native verifies complete groups, bound labels, locked elements, geometry and reciprocal relationships. Editing-group extraction and mixed frame-root selections remain restricted. |
| Undo/redo representation | Consolidated | Offline entries now hold original HistoryDelta (elements and observed appState), as room history does. Snapshot fallback retains file payload and unknown document metadata. |
| Selection capture | Extended | Native drawing, image import, clipboard cut/paste, library insert and embed commit record the post-operation selection in the same history entry. Tool-lock final selection is accounted for. |
| Remaining | Partial | Embedded frame activation/clipping, exact binding suggestions and z-order during drawing, live frame highlighting, full group-editing frame transfers, history stack/storage unification and runtime verification. |

React production entry/fallback unchanged. No tests, build, typecheck or
CI were manually run. Source inspection is not evidence that these
paths compile or pass behavioral acceptance.

## SVELTE-FINAL-PARITY — routed arrows and history follow-up (2026-12-04)

Baseline: `9a2b072c514beb5ba0cf2c7fe93eac1669238c52`. This ledger is a
source implementation report, not a runtime acceptance report.

| Capability | Source status | Details / remaining limits |
| --- | --- | --- |
| Ordinary and elbow arrow editing | Consolidated | Native vertex and segment gestures use CoreEditorSession.previewLinearDocument. Original LinearElementEditor, binding APIs and orthogonal router compute geometry; specialized legacy adapters remain for compatibility callers. |
| Complex elbows | Extended | Graph eligibility allows valid group/frame membership, captions and original bindable element types. Fixed-segment move/release and endpoint reconnection share the graph transaction; same-target elbow reconnection remains deliberately rejected. |
| Selected arrow endpoints | Extended | Shift/rectangle/all-point selection can include both ends. Original binding strategy handles endpoint sets; interior vertices are checked against intended world geometry. Orbit endpoints are recalculated after interior edits. |
| Binding replacement | Corrected | Shared binding edge finalization removes the old reciprocal reference before attaching to a different target. |
| New elbow creation | Extended | Final endpoint bindings use the shared graph transaction; legacy ordinary arrow creation policy is not yet unified. |
| History replay | Consolidated | HistoryDelta.applyElementChanges provides the original version/nonce policy to offline and collaborative paths. File history retains exact content/metadata snapshots for lossless fallback and fresh element revisions for live session restores. |
| Observed state history | Extended | CoreEditorSession accepts before/after state at document action and gesture boundaries. Original AppStateDelta restores eligible selection; document is installed before restored state. Native undo/redo no longer unconditionally clears selection. |
| Full history/storage parity | Partial | Offline metadata-aware snapshots and collaborative Store/History stacks remain separate, because element deltas alone do not preserve arbitrary file metadata and binary files. Exact selection state for all asynchronous creation paths and point-level history remain partial. |
| Remaining UI and graph parity | Partial | Binding suggestion/z-order parity, all arbitrary imported graph combinations, legacy creation and other specialized adapters, mobile/collaboration edge cases still require work. |

React production entry/fallback unchanged. Source review only: tests,
build, typecheck and CI were not manually invoked. Runtime correctness of
the new multi-endpoint, fixed-segment and history paths remains unverified.

## SVELTE-FINAL-PARITY — linear graph editing and action consolidation (2026-12-04)

Baseline: `cba67ebc2cf79bd5cf76f35f33ccb99665a7c1a0`, including intervening
work on polygon editing, selection rectangles and grid/angle modifiers.
This follow-up describes implemented source paths, not runtime acceptance.

| Capability | Source status | Shared implementation / remaining limits |
| --- | --- | --- |
| Ordinary lines and arrows in valid binding graphs | Extended | CoreEditorSession.previewLinearDocument uses original LinearElementEditor; guarded point moves, insert/remove, caption reflow and preservation of unaffected vertices. Imported normalization is checked in world coordinates. |
| Single ordinary arrow endpoint drag | Extended | Original binding strategy and reciprocal reference updates; grid/angle modifiers and binding preference. Exact live suggestion/z-order parity and simultaneous bound endpoint drags remain partial. |
| Midpoint handles | Extended | Original editor visibility/segment-length rules; stable segment indices when handles are omitted. Shared midpoint insertion without React pointer-state adapter. |
| Multi-vertex actions | Extended | Shared duplication and deletion reflow captions; deleting all vertices uses original element deletion/binding cleanup. |
| Complex duplicate/delete | Consolidated | Live native dispatcher uses original actions for ordinary and complex selections. Shared graph preflight validates selected group and implicit frame/caption closure, including locks. Existing transaction graph, tombstone, identity and geometry guards remain. |
| Elbow routing, arbitrary mixed imported graphs | Partial | Specialized elbow routes remain. Broken/ambiguous graphs may still be rejected. |
| History | Partial | Offline metadata-aware history and collaborative Store/History remain separate; full unification and runtime verification not done. |

No tests, build, typecheck or CI were manually run. React production entry
point/fallback unchanged. Source review is not a substitute for runtime
acceptance, especially for bound-arrow dragging, duplicate/delete with
nested frames and undo/redo.

## SVELTE-FINAL-PARITY — tools, links and transform follow-up (2026-12-03)

Baseline: `7130eec73a3eb58064b871f0b28d10078612965d`.
This section supersedes earlier "missing tools" statements. Status below
describes implementation in source, not runtime acceptance.

| Capability | Source status | Shared implementation / remaining gaps |
| --- | --- | --- |
| Internal element/group link picker | Implemented | Shared action metadata and hyperlink action; canvas/pasted same-document targets, source version/nonce and interaction guards. Locked targets are not canvas-pickable. |
| Sticky note | Implemented for eligible notes | Original constructors, shared creation geometry, note layout, bound text, property actions and N shortcut. Rotated/nested text editing and exact text-session history parity remain partial. |
| Bucket fill | Implemented | Both hosts delegate to bucketFillCore: polygon solver, restyle, frame/group membership, insertion and color cycle; native B shortcut and controls. Temporary Alt-eyedropper UX remains incomplete. |
| AutoShape | Implemented | Both hosts delegate to drawShapeCore for final recognition, arrow upgrade and bindings. Native Shift+X, sketch preview, text entry and guarded commit. Exact original trail animation and gesture/text-session edge cases remain unverified. |
| Marquee/lasso selection | Extended | Live native adapter uses core selection units; existing mutation guards remain in force. |
| Transform gestures | Extended | Original side handles where offered, rotation snapping, center resizing, aspect-ratio modifiers; frame/group-specific UI remains separate. |
| Selection validation | Optimized | Drag/transform selection membership uses Sets rather than nested linear lookups. |
| Arbitrary mixed binding graphs, complete linear editor, history, mobile, collaboration | Partial | No claim of full parity; existing eligibility constraints and host-specific paths remain. |

React production entry/fallback unchanged. Shared tool logic extracted from React
rather than introducing a second geometry engine. Source inspection only;
tests, build, typecheck and CI were not manually invoked. Runtime acceptance
(including cross-editor round trips, undo/redo and protected/imported graphs)
remains pending.

## SVELTE-FINAL-PARITY — core, element editing and actions follow-up (2026-12-03)

Baseline: `992b7a77d8599bde2642251516c6761ada4c60f8`. This ledger
supersedes older status descriptions where the paths overlap. Source changes
only; runtime verification, tests, build and typecheck were not run.

| Capability | Source status | Notes / remaining work |
| --- | --- | --- |
| Tool activation and keyboard routing | Implemented for supported native tools | Shared React/native activation, temporary hand/eraser restoration, tool lock Q, arrow routing cycle, preferred selection |
| Creation style | Implemented for supported primitive drawing tools | Current stroke, fill, width, opacity, roughness, roundness, arrowheads, font and freehand settings; native default controls use shared property actions |
| Linear and freehand geometry | Implemented for eligible paths | First local point is origin, including reversed strokes |
| Midpoint insertion and drag | Implemented for eligible independent paths | One gesture/undo step; cancellation and return-to-origin handled from original and inserted baselines |
| Complex duplication and deletion dispatch | Implemented for eligible selections | One action-manager transaction, existing complex duplication validation, no partial-selection duplication or fallback deletion bypass |
| Help and element-link copy | Implemented | Shared action metadata and native host adapters; command palette integration |
| Shared graph validation | Extended | Duplicate element IDs (including tombstones) and frame cycles detected; preexisting imported defects remain distinguishable |
| Arbitrary mixed binding graphs, full linear editor parity | Partial | Eligibility gates remain; graph combinations, midpoint snapping and advanced transforms need further work |
| Offline history and complete shared document lifecycle | Partial | Existing offline/collaboration history distinction remains |
| Remaining original actions and tools | Partial | Element-link target picker, sticky note, bucket fill, autoshape and associated controls remain incomplete |

React production entry point and fallback are unchanged. React tool activation and
two host-action definitions reuse the same metadata as Svelte. Neither a full
feature parity claim nor a runtime acceptance claim is made.

## SVELTE-FINAL-PARITY — implementation ledger (2026-12-03)

Baseline observed at the start of this pass: `a65e5f2018ad4cacf13fcb78bf2d4b8ea67c8979`.
Status describes source implementation, not runtime acceptance. "Implemented"
means the specified path exists, "Partial" means limited coverage, "Missing"
means no native counterpart was identified. No row is marked verified:
tests, build, typecheck and CI were deliberately not invoked.

| Original editor capability | Implementation | Remaining acceptance / gaps |
| --- | --- | --- |
| Ordinary shapes, independent drag/resize/rotate, grouping and frame membership | Implemented | Cross-editor document round trips and edge cases |
| Arbitrary nested groups, frames, labels, mixed ordinary/elbow bindings | Partial | Unsupported graph combinations remain guarded; no blanket relaxation |
| Linear selection, multiple vertex movement, deletion/duplication, finalize and click-built paths | Implemented for eligible elements | Midpoint click inserts and selects a vertex; keyboard movement uses the same validated core multi-point operation |
| Segment editing and midpoint snapping | Partial | Supported midpoint/endpoint solver and complex elbow fixed segments; full midpoint drag and complex graph parity remain |
| Raster crop, pan crop window, polygon finalize | Implemented for eligible elements | Rotated/linked/imported cases require acceptance |
| Embeddables and internal links | Partial | Provider validation, sandbox and current-document navigation exist; complete clipping and link selection UI remain |
| Properties, numeric statistics, library, search, export, context commands | Partial | Functional native implementations exist; original iconography, controls, dialogs and layout not identical |
| Tool keyboard mappings | Implemented for supported tools | Shared original letter/digit metadata, preferred selection tool, localized shortcut help; tool lock/toggle cycling not fully migrated |
| Sticky note, bucket fill, auto-shape tools | Missing native authoring | Do not expose unsupported actions as working |
| Locale, RTL, theme and accessibility | Partial | Shared translations, modal focus, logical panel positioning; remaining literal labels, complete RTL and keyboard/screen-reader review |
| Touch/pinch and stylus | Partial | Capture recovery on multi-touch promotion, palm interruption protection, pen mode, original pressure simulation, coalesced pen samples; real device acceptance and full mobile UI remain |
| Room protocol, files, presence/follow, reconnect | Partial | Original wire/storage/reconciliation reused; delayed callbacks scoped to connection, stale encrypted cursor sends rejected; concurrent offline edits/reconnect and two-peer acceptance remain |
| History and action architecture | Partial | Persistent core controller/session, shared action dispatcher and original collaborative history; offline fallback and duplicate host adapters still present |
| React/ReactDOM/Jotai-free native runtime | Partial | Shortcut metadata and formatter are framework-neutral; lazy feature dependency audit and bundle verification remain |
| Large-scene and gesture performance | Partial | Long freehand bounds no longer use spread arguments; scene transaction copies, cache allocation and real performance still need profiling |

This pass additionally made room startup idempotent and cleaned up
connection-scoped timers on disconnect. The original tool shortcut table is
now shared via `packages/excalidraw/components/toolShortcuts.ts` by React
and Svelte; shortcut formatting uses `i18nCore` rather than the React/Jotai
locale hook. The native keyboard dispatch uses that table and a separate
existing Shift+A elbow shortcut. Supported point insertion and nudging go
through existing native adapters to the original linear editor rather than
writing point arrays directly. Pen-mode controls and capture recovery are
native host interaction code; element creation still uses original element
constructors. No safety guards, document formats or wire schemas were
intentionally weakened or replaced.

The React fallback and production entry point are preserved. **This is not
a declaration that migration is complete.** The detailed historical sections
below retain the status at their respective implementation checkpoints.

## Numeric drag, ordinary arrow binding and room lifecycle continuation (implementation only)

- Native numeric fields now support mouse/touch/pen label dragging through
  the original single and multiple selection stats handlers, including
  stepped changes with Shift. Each animation-frame preview is recomputed
  from the gesture baseline; release adopts one document transaction,
  cancellation or a peer document replacement discards the preview.
  Grid step remains a local preference. Frame resize candidate highlighting
  uses the original callback output; final frame membership is applied only
  on release. The pointer gesture is captured and cancelled on loss of
  capture, stale selection, document replacement or Escape.
- Fixed original shared statistics crop handlers: reflected Y coordinates,
  scene-unit to natural-pixel conversion for relative changes, and vertical
  minimum size. Arrow stats movement now detaches reciprocal bindings on
  the live Scene element instead of mutating the gesture snapshot.
- Previously unbound independent ordinary arrows can acquire endpoint
  bindings using the existing core solver. Opposite endpoints, intermediate
  vertices and unrelated elements are validated before adoption. Newly
  drawn elbows attempt both endpoint bindings through the existing orbit
  router; unsupported mixed graphs are not force-bound.
- Shared geometry transition validation now includes freedraw points.
- Room reconciliation retains unchanged element identities after the
  original isolated restore/reconcile/bump pipeline. Image download errors
  are eligible for retry on reconnect; duplicate requests are deduplicated
  and asynchronous image loads do not overwrite existing files. Persistence
  completion checks the connection identity before clearing the dirty flag.
- Tests, typecheck, builds and CI were not manually run. The new interaction
  paths, exact original gesture/visual parity, complex grouped/bound arrows,
  mobile and stylus behavior, runtime dependencies, and measured performance
  still require acceptance. React compatibility and production entry point
  are unchanged.

## Multi-point bindings, embeds and native UI continuation (historical implementation status)

- Supported multi-point arrow endpoint rebinding/detachment and internal
  vertex movement use the original linear editor and binding solver, preserving
  stationary vertices and reciprocal relationships. Mixed graphs outside the
  supported scope remain guarded.
- Offline history now attempts original ElementsDelta replay for insertions,
  deletions and order changes. Snapshot fallback remains authoritative when
  replay cannot safely reproduce the target. Immutable element snapshots are
  shared privately across history entries; memory and timing are unmeasured.
- Native embeddable creation and link editing use original element constructors,
  provider URL parsing and validation. Explicit interaction mounts a sandboxed
  iframe; unactivated content remains a canvas placeholder. No arbitrary
  imported iframe execution or same-origin sandbox privilege is enabled.
  Embedded frames requiring clipping and provider behavior need acceptance.
  The shared hostname matcher now respects its supplied allowlist.
- Context commands use the original action registry and eligibility checks,
  including keyboard invocation, focus restoration and touch-accessible menu.
  Canvas settings and selection properties are separated from the tools strip.
  Native dialogs use browser modal focus containment; responsive tool overflow,
  touch target sizes and themed application chrome are implemented.
- Language choice uses the original locale loader and is saved separately from
  document data. Native shared labels update without remounting the document;
  the compatibility editor receives the same locale. Remaining literal host
  strings, RTL and complete original visual/accessibility parity are open.
- Shared numeric dimension handlers import element bounds directly; render
  environment imports use the public element surface. An opt-in Vite guard
  (EXCALIDRAW_ASSERT_NATIVE_ENTRY=1) checks eager native entry chunks for
  React/ReactDOM/Jotai dependencies during a future build, excluding lazy
  compatibility entry points by following only static import edges. This is
  not a proof of complete dependency removal and does not check all deferred
  feature paths.
- No tests, builds, typecheck or CI were manually run. Original React fallback
  and production entry point are preserved. Full gesture and imported graph
  parity, statistics drag controls, original panel/palette/keyboard behavior,
  complete localization and measured performance remain outstanding.

## Continuation from d42f578 (historical implementation status)

- Native registry includes 78 shared synchronous action definitions and 14
  host/history adapters. The original midpoint snapping action now controls
  supported straight-arrow and elbow endpoint binding, using the original
  midpoint candidate and binding solver at current zoom. Grid/angle-lock
  modifiers suppress midpoint snapping. Fixed empty-target elbow movement.
- Original numeric statistics handlers for single elements, multiple
  selections, groups, text and crop are shared between the React panels and
  the native host. Native typed edits expose X/Y, width/height, rotation,
  font size and grid step. Edits use the isolated DocumentActionTransaction
  and one durable history commit; stale inputs are rejected after document
  or selection changes. Grid step remains a local editor preference.
  Mixed values and unsupported/locked targets are handled conservatively.
  Drag-to-adjust statistics inputs and exact original panel styling remain.
- Reversible wrapping is available in collaborative rooms for the previously
  supported native selection scope. Container tombstones are authorized by
  version and nonce; peer updates retain the restoration cache only when
  its freed text and affected arrows still match the recorded revisions.
  A relevant or ambiguous change discards the cache rather than restoring
  stale relationships. This is not a new collaboration protocol.
- Room commit ordering now uses original immutable fractional-index repair,
  preserving untouched element identities instead of cloning every element.
- No tests, builds, typecheck or CI were manually run. Full original
  gesture/graph coverage, multi-point arrow binding, embeds, original
  menu/dialog/mobile/accessibility/localization parity, React-free runtime,
  history consolidation, measured performance and acceptance remain open.

## Selected-vertex, click-path, room presence and file continuation (historical implementation status)

- Native registry retains 77 shared synchronous action definitions and now
  registers 14 host/history adapters, including distinct Save and Save As
  commands with shared original action metadata.
- Selected-vertex drag uses the original LinearElementEditor.movePoints in one
  isolated operation; the native adapter validates selected and stationary
  global coordinates before accepting the result. The gesture retains its
  original baseline and commits only once. Click-built line/arrow drafts use
  core point bounds and the same finalize path closure/polygon validity as
  React; drafts never enter document history before completion. Multi-point
  binding and complete linear interaction parity remain unimplemented.
- Room roster and idle/active/away state use the original IDLE_STATUS message.
  Follow and viewport updates use the original server follow events,
  encrypted USER_VISIBLE_SCENE_BOUNDS and follow-room routing, and the core
  viewport fitting helper. Disconnect and teardown clear native follow and
  presence state. No protocol or encryption change was made.
- Native Open and Save use the original browser filesystem wrapper and image
  re-save helper. MIME normalization preserves File.handle. The active handle
  is scoped to the local workspace, not serialized, and never used implicitly
  to overwrite a private file from a collaborative room.
- Native internal element/group links use the original generation, parsing,
  group resolution and viewport fit helpers. Navigation is limited to the
  current document URL; full canvas link and embed UI are not migrated.
- Remaining: full binding/midpoint/graph/linear gesture parity, collaborative
  reversible wrap, embeds and full link UI, editable stats and original
  dialogs/mobile/accessibility/localization, unified offline history, bundle
  dependency removal and performance audit. Cross-editor room and file
  acceptance and comprehensive regression checks are outstanding.
- No tests, typecheck, builds or CI were manually run. This section supersedes
  historical statements below that presence/follow, active file handles and
  selected-vertex/click-path creation were absent. It does not certify parity.


## Wrap, search, export and linear-editor continuation (implementation only)

- Native registry includes 77 shared synchronous action definitions and
  13 host/history adapters. Original React wrappers retain their
  rendering and reuse the extracted implementation.
- Reversible container wrapping uses the original AppWrap implementation,
  per-editor cache and revision/nonce-authorized restoration of tombstones.
  Native wrap is local-document only and guarded against locked/grouped
  roots. Cache resets on selection change, undo/redo and document replacement.
- Original canvas text/frame search is now a synchronous headless core;
  React and Svelte supply debounce and UI independently. Native search has
  result navigation and the original interactive highlight rendering.
- Export preferences are shared and a native export dialog supports
  selection, background, scale, embedded scene and dark output. Existing
  top-level quick exports remain distinct. Stats show scene and selection
  geometry/counts (read-only, not the complete original properties panel).
  Hints cover the currently supported gestures only.
- Original toggle-linear-editor, finalize, and point deletion/duplication
  logic are shared. Native independent open lines/arrows support point
  selection, Shift selection, point deletion and duplication, single-point
  dragging, and finish. Multi-point drag and multi-click creation remain
  outstanding. Arrow binding toggle controls supported creation/reconnection
  paths and preserves unrelated existing relationships.
- Remaining gaps: midpoint binding snapping, full linear/shape-switch
  gesture parity, rich original stats and dialogs, live follow/element-link
  navigation, active-file handles, and complete React-free verification.
- Tests, typecheck, builds and CI were not executed as requested.



## Object snapping, palette and canvas action continuation (implementation only)

- Native registry now includes 66 shared synchronous action definitions
  and 12 host/history adapters. Original React wrappers retain their
  rendering components and use the extracted action logic.
- Object snapping uses the original point/gap algorithms, per-gesture native
  reference caches and original interactive renderer's snap guides. Grid and
  object modes are mutually exclusive. Arrow endpoint binding remains a
  separate solver. Rotated/aspect-constrained resize, complex arrow and frame
  drag snapping remain restricted.
- Native command palette uses eligible no-argument actions from the registry
  and rechecks eligibility at execution. It does not duplicate action
  implementations. The original palette shortcut is shared.
- PNG/SVG clipboard export delegates to original selection/export algorithms;
  plain-text clipboard export uses the original text extraction.
- Shape conversion uses the original constructors for independent generic
  shapes and unbound non-elbow line/arrow conversion. Full reversible linear
  conversion cache and conversion of linked/labeled shapes are outstanding.
  Hyperlink action supports normalized safe links on native independent
  elements; embeddables and internal-link navigation are not migrated.
- Canvas background, theme and confirmed clear are shared. Clear is currently
  local-document only and retains files for undo. Duplicate list marker
  progression is now applied within the same isolated action transaction
  before the single history commit.
- Remaining native action gaps include full linear-editor/finalize semantics,
  reversible wrap, original dialogs, active-file save handles, full export
  configuration, search/stats/hints, binding/midpoint toggles, collaboration
  follow, and wider graph eligibility. React-free bundle parity not verified.
- No build, tests, typecheck or CI executed as requested.



## Specialized actions and browser-host continuation (implementation only)

- Native registry now includes 60 shared synchronous action definitions.
  Undo/redo, native copy/cut/paste, download/open and add-to-library use
  shared action metadata with explicit browser-host adapters.
- Added shared frame select/empty/wrap, bind/unbind text, wrap text into a
  container, text auto-resize, copy/paste styles, toggle polygon and crop
  entry. Existing React modules re-export extracted helpers.
- Added view/zen modes, shared deselection and frame rendering toggle.
  Object snapping, hints, stats, binding and midpoint preferences are
  extracted but not exposed as native commands until their behavior is
  implemented. No checkbox pretending that an unsupported feature works.
- No active-file handle overwrite, original rich clipboard export, original
  modal/menu/palette parity, full linear/finalize/shape-switch integration,
  follow actions or all preference controls yet. Native file downloads and
  clipboard validation retain existing behavior. Protected graph edits
  remain conservative.
- No tests, builds, typecheck or CI executed. This is implementation progress
  only; not a verified React-free or production-ready editor.


## Shared actions continuation (implementation only)

- React and native Svelte now use the same typed action dispatcher. Native
  registers 45 shared synchronous action definitions plus undo/redo
  adapters sharing the original shortcut metadata; the React registration
  wrappers own JSX panels. No synthetic React App instance is mounted.
- Shared actions cover selection, group/ungroup, z-order, alignment,
  distribution, locking, grid, property changes, typography, arrow types,
  flip, basic duplication/deletion and viewport navigation.
- The native host executes document actions on isolated scenes and checks
  identity, revision, fractional order, finite geometry, locked elements
  and reciprocal relationships before adopting results. Safe complete
  multi-selection styling and font loading guards are implemented. List
  marker continuation is a separate history operation for shared duplicate.
- The original safe native frame and complex-group duplication/deletion
  paths remain where shared action eligibility is not established.
- Not yet migrated through the common registry: clipboard/file/dialog/menu
  host actions, interactive linear/shape-switch/finalize commands, further
  text/frame/crop actions, view/theme and other preference actions,
  collaboration-specific commands. The native property UI is not a complete
  replacement for all React action panels. Native object snapping/follow
  still need their own real capabilities.
- No build, test suite, typecheck or CI executed as requested; runtime and
  bundle parity are unverified.


## Latest continuation from 26ae49d (implementation only)

- Original grid toggle action extracted as `gridModeCore.ts`; React registers
  the same action and native Svelte calls it. Native grid drawing/dragging
  delegates to original grid and drag math. General action host and object
  snapping are still outstanding.
- Original `renderInteractiveScene` is mounted directly with a minimal
  rendering host contract. Original selection, collaborator, marquee and
  transform-handle painting is reused; protected specialized native gesture
  affordances remain and must be reconciled with the original pointer path.
- Live core scene synchronization is durable-only; preview computations
  still use isolated scenes. Pointer-up and cancellation now account for
  final coordinates, rejected previews and pointer-capture ownership.
- Interactive raster crop delegates to `cropElement`, `uncropElementSides`,
  `resizeTest`, `getResizeOffsetXY` and the original crop renderer. Original
  crop content pan math is extracted as `moveCropRegion` and consumed by
  both React and Svelte via their respective transaction paths.
- Room-leave failure preserves the mounted native editor and local history.
  Added regression fixtures for grid drag and crop resize/pan/uncrop.
- No build, typecheck, unit/browser tests or CI executed. No parity or
  React-free bundle claim. All previous acceptance requirements remain.

## Final-migration continuation (implementation only)

- Original `History` and `HistoryDelta` now live in the element package; React
  re-exports these classes and collaborative Svelte sessions use them. Offline
  snapshot history is unchanged. The historical inventory below describes
  earlier migration stages, not completed parity.
- Original action manager execution/key dispatch is separated from JSX panel
  rendering; React retains its subclass. Select All uses one common element
  eligibility function. A full native action host is not yet implemented.
- Original locale loading and translations are separate from the React/Jotai
  hook. Native startup loads the existing Russian locale before mounting; some
  labels still require conversion.
- Static/interactive layers are separated and original border/cursor painting
  reused; render requests are frame-batched. Not all interactive affordances
  or large-scene transaction copies are migrated.
- Legacy workspace migration is intentionally non-destructive; old malformed
  drawings or missing files are reported rather than silently discarded.
- Room publishing is coalesced and stale async work guarded by socket identity.
  Follow/idle presence and full two-client compatibility remain open.
- No build, typecheck, unit/browser tests or CI were executed. Existing checks
  have not been disabled. Production React and the lazy fallback remain until
  parity and data preservation are verified.


The migration must **reuse Excalidraw's domain logic**, not create a
second geometry/binding engine. Svelte is the UI host. This file tracks
actual imports and the remaining architectural debt; the current PR is
still an unverified draft.

## Native host integration milestone (current draft)

- Core document session additionally owns reciprocal caption layout and image crop/reset operations. Svelte adapters call the persistent session.
- The Svelte canvas invokes original `renderStaticScene` with core AppState and original image cache; the separate interactive canvas now reuses original selection-border and collaborator-cursor painting. Native gesture handles still remain.
- A separate built `@excalidraw/excalidraw/headless` export supplies original renderer, viewport, file decoding/export, library merge, encryption, reconciliation and backend serialization helpers. The React editor is not mounted by this path; transitive dependency elimination still requires audit.
- Clipboard uses original Excalidraw JSON MIME/payload for compatible graphs, accepts older native payloads, and handles plain text and raster files. Native library import/export uses original file parser, serializer and merge algorithm.
- Svelte persists committed scene/library/theme atomically in its own IndexedDB workspace. When absent, it attempts a read-only copy of original same-origin drawing, files, library and theme; invalid or missing data aborts migration and original storage is retained. Pointer previews are not saved or exported. PWA build configuration reuses the repository's existing plugin; pinch uses the original viewport zoom calculation.
- Original socket event names, room keys, message formats, encryption/decryption, restore/reconciliation sequence and backend services are shared. Native room UI explicitly creates/joins rooms, broadcasts committed scenes, saves encrypted scenes and files via the same Firebase service, receives peer changes and cursors. A joined room starts separately from the private local workspace; newly created room strips deleted objects and unrelated file data.
- Encrypted snapshot links reuse the existing backend, encryption, and file storage. Room commits preserve deletion tombstones and monotonic versions on undo. Previously peer changes reset snapshot history. Native room sessions now use the original Store and History, synchronize the peer baseline without clearing local stacks, and cancel only transient gestures. Concurrent history semantics, reconnect and follow/idle parity still require acceptance.
- No typecheck, build, tests, network room smoke or offline checks run per user direction. Production React entry point and fallback remain; this is implementation progress, not verified complete parity.

## Shared style and typography commands (previous continuation)

- `CoreEditorSession.previewStyleDocument` owns the existing style-property validation, roundness selection, immutable Excalidraw revision updates and document graph validation.
- `CoreEditorSession.previewTypographyDocument` owns text-property mutations, original font metrics and bound-container reflow via `redrawTextBoundingBox`, and standalone text anchor preservation using `getTextAnchorRatios`. The command runs through the controller's existing preview transaction.
- Svelte's `native/styles.ts` and `native/textStyles.ts` retain only UI eligibility and font-menu restrictions. `NativeEditor.svelte` passes its persistent session to both commands; standalone consumers retain a temporary-session compatibility path.
- Existing style/typography editing eligibility has not been broadened. Remaining work includes the original React action integration, arbitrary multi-selection styling and other specialized gestures.
- Build, tests and CI execution are deferred at the user's request. This is unverified implementation, not a feature-parity claim.

## Shared controller and AppState milestone (PR #2)

The persistent `CoreEditorController` now owns the **whole typed Excalidraw
`AppState`**, initialized with the original `getDefaultAppState` rather than
duplicated defaults. Existing selection/group editing and active-tool APIs are
backed by this same object; `getAppState`/`setAppState` expose other core
preferences and editor UI state. The `CoreEditorSession` retains the original
Scene and the core element-delta undo/redo lifecycle.

The native Svelte host subscribes to **one core AppState snapshot**. Its
selection, editing group, active tool, zoom and scroll now derive from that
snapshot. Wheel zoom, mouse pan, fit-to-view, viewport resize and 100% reset
update the core state instead of local independent Svelte zoom/pan stores.
The pixel-pan conversion is only a display-coordinate boundary: Excalidraw
owns `zoom.value`, `scrollX` and `scrollY`. Imported file background color
and host theme are synchronized explicitly. The JSON scene's arbitrary
`appState` fields are **not** blindly cast to runtime AppState.

**Still open:** Route the remaining clipboard serialization, text, style,
frame, import/export and specialized tool gestures through shared controller
commands. Replace the remaining native algorithm-specific adapters only
after all their call sites have migrated and React/Svelte behavior has
actually been checked. The React implementation remains the fallback.
No build, tests or CI were executed in this milestone; parity is not verified.

## Shared document commands (latest refactor)

- `CoreEditorSession.previewDragDocument` and `previewTransformDocument`
  now own original-pointer-snapshot gesture previews, graph-integrity
  validation, and immutable document adoption. Native Svelte calls these
  commands directly for dragging, nudging, single/group transforms and
  frame-resize previews.
- `CoreEditorSession.previewDeleteDocument` and
  `deleteCoreDocumentElements` now own binding-aware deletion for the
  Svelte Delete key, eraser and native clipboard cut.
- `applyCoreDocumentTransaction` preserves imported indices, unrelated
  object identities, appState, files and unknown document metadata while
  adopting the original Excalidraw Scene's changed elements.
- Removed the Svelte-only `dragNativeGraphWithCore`,
  `transformNativeGraphWithCore` and `deleteNativeElementsWithCore`
  wrappers, together with their duplicate document-adoption logic.
- Existing `withNativeCoreScene` and operation-specific adapters remain for
  unported editing paths (specialized binding, typography, framing, crop,
  clipboard serialization). Do not remove them until their
  consumers have moved to shared commands. There is still no complete
  parity with React's pointer controller / history / collaboration lifecycle.
- Added core-session regression scenarios for immutable document previews,
  drag repeatability, undo/redo, bad selections and deletion. They are
  **not executed**; typecheck, build, CI and browser parity remain pending.

## Group, layer, layout and insertion consolidation (current PR head)

- `CoreEditorController.previewReorderSelection` invokes the original four
  Excalidraw z-order commands. `CoreEditorSession.previewReorderDocument`
  validates fractional indices, stable content, unchanged IDs and no newly
  broken reciprocal references. Reordered neighbors with unchanged element
  data retain their source object identity.
- `CoreEditorController.previewLayoutSelection` invokes original
  `alignElements` / `distributeElements` using group-aware logical
  selection units. `CoreEditorSession.previewLayoutDocument` validates
  graph integrity and adopts only successful original-core mutations.
- `CoreEditorController.previewGroupMembership` delegates group ID ancestry
  mutation to original `addToGroup` / `removeFromSelectedGroups` via
  `Scene.mutateElement`. The session validates that no unrequested metadata,
  geometry or reciprocal links change; Svelte's existing safety checks still
  determine which imported groups can be edited.
- `CoreEditorSession.commit` now runs `syncInvalidIndicesImmutable`
  at the insertion boundary. Svelte's own ordering helper is reduced to a
  compatibility re-export, with no independent algorithm.
- The Svelte `layoutNativeSelectionWithCore` and
  `moveNativeLayerWithCore` mutation wrappers were removed; their
  `native/layout.ts` and `native/zOrder.ts` modules keep only eligibility
  checks for existing native UI capabilities.
- Added regression cases for z-order, layout, nested group ancestry,
  immutable document data, undo/redo, and insertion indices. **Not executed**
  in this environment. This is not evidence of React/Svelte feature parity.

## Original duplicateElements consolidation

- The native independent/group duplicate path no longer calls
  `duplicateElement` repeatedly or runs a separate reciprocal-link repair
  pass. It delegates to `CoreEditorSession.previewDuplicateDocument`, which
  invokes the original `duplicateElements` on isolated copies.
- Core now owns duplicate IDs, group-ID remapping, bound text, arrow links,
  offsets, fractional-index repair, and source document immutability.
  The Svelte layer retains conservative selection/graph eligibility checks.
- Existing native frame duplication still has its dedicated guard and uses
  original `duplicateElements`, pending cross-editor frame parity tests.
- Additional nested-group duplication and undo/redo regression fixtures are
  authored but **not executed**. In particular, clipboard and imported-graph
  parity remain unverified.

## Reused directly in `examples/with-svelte`

| Native adapter | Existing Excalidraw implementation | Current usage |
| --- | --- | --- |
| `native/scene.ts` | `@excalidraw/element`: `newElement`, `newLinearElement`, `newArrowElement`, `newTextElement`, `newFreeDrawElement`, `getTextAnchorRatios`, `measureText`, `wrapText`, `hitElementItself`; `@excalidraw/math`: `pointFrom` | All native shape constructors, text metrics, precise pointer hit tests |
| `native/selection.ts` | `@excalidraw/element`: `getElementBounds`, `elementsOverlappingBBox`; `CoreEditorSession.previewDuplicateDocument` wraps original `duplicateElements` | Type-aware marquee geometry and conservative duplicate-selection eligibility; Excalidraw core owns IDs, nested groups, seeds and reciprocal binding repair |
| `native/groupEditing.ts` | `@excalidraw/element`: `getElementsInGroup`; original group-ID ancestry | Enter/exit nested group editing levels, select immediate child units and move individual boxes through original core drag/binding updates |
| `native/groups.ts` | `@excalidraw/element`: `getElementsInGroup`; `CoreEditorSession.previewGroupMembershipDocument` | Safe selection and nested ancestry eligibility only; the original core now mutates group IDs and versions |
| `native/importedOrbitRepair.ts` | `@excalidraw/element`: original `bindBindingElement` and core orthogonal rerouting | Explicitly restores missing reverse orbit refs of validated imported elbow arrows; no automatic repair or arbitrary normalization |
| `native/importedBindings.ts` | `@excalidraw/element`: `bindBindingElement` through original `Scene` | Explicitly restores missing reverse arrow references in limited legacy inside-bound imports; validates every repaired link and forbids unrelated mutations |
| `native/innerElementTransforms.ts` | `@excalidraw/element`: original `transformElements` using single-element resize/rotation; isolated core Scene | Core resize and rotation for individual validated inner boxes, preserving group ancestry, captions and arrow links |
| `native/linkedGroupTransforms.ts` | `@excalidraw/element`: `resizeMultipleElements`, `transformElements`, original Scene via adapter | Rotates and uniformly resizes complete simple bound-arrow/box groups, including reciprocal captions; rejects any orphaned/unbound or foreign reference after a core transaction |
| `native/groupTransforms.ts` | `@excalidraw/element`: `getCommonBounds`, `rescalePointsInElement`, core `resizeMultipleElements` and `transformElements` via adapter, bound-text dimensions; `@excalidraw/math`: `pointRotateRads` | Nested groups containing boxes, reciprocal captions, unbound two-point lines/arrows and uncropped embedded raster images delegate resize/rotation to core; linked arrows remain guarded |
| `native/transforms.ts` | `@excalidraw/element`: `getTransformHandles`, `getNextSingleWidthAndHeightFromPointer`, core `dragSelectedElements`, `resizeSingleElement` and `transformElements` via adapter; `@excalidraw/math`: `pointRotateRads` | Dragging, single-box and labeled-box transforms, and uncropped embedded-raster resize/rotation delegate to core; cropped rasters and complex imported links retain guarded legacy paths |
| `native/clipboard.ts` | Original whole-frame `duplicateElements` via frameDuplicate; core session's reciprocal deletion | Clipboard extraction by new IDs instead of array position, whole-frame cut and paste, preserving children and original frame graph |
| `native/frameDuplicate.ts` | `@excalidraw/element`: `duplicateElements`, `syncMovedIndices` | Whole-frame copy with child remapping, original nested group identity and reciprocal links; conservative imported graph validation |
| `native/frameDrop.ts` | `@excalidraw/element`: `isCursorInFrame`, `isElementInFrame`, `addElementsToFrame`, `removeElementsFromFrame` | On pointer-up, safely adopts or releases a single unbound root on crossing frame boundaries; preserves history and original ordering |
| `native/frameMove.ts` | `@excalidraw/element`: original `dragSelectedElements` via core Scene | Validates complete frame drags, including all child translations and unchanged external references; rejects incomplete imported group ancestry |
| `native/frameResize.ts` | `@excalidraw/element`: `getTransformHandles`; `CoreEditorSession.previewTransformDocument` | Frame eligibility and handle picking; shared core geometry and original frame-membership reconciliation |
| `native/frames.ts` | `@excalidraw/element`: `newFrameElement`, `getElementsInNewFrame`, `addElementsToFrame`, `getCommonBounds`, `removeAllElementsFromFrame` | Frame creation, automatic membership, wrapping selection, drag with original core, unwrapping without deleting children |
| `native/laser.ts` | `@excalidraw/laser-pointer`: original `LaserPointer` stroke smoothing and outline generation | Adds transient non-document laser pointer gestures; native canvas paints returned core polygon, no scene mutation or undo |
| `native/lasso.ts` | `packages/excalidraw/lasso/utils.ts`: original `getLassoSelectedElementIds`, `getElementLineSegments` | Native freehand polygon selection, full-containment/intersection modes, complete safe group selection and frame-aware clipping |
| `native/eraser.ts` | `@excalidraw/element`: original element hit-testing and `fixBindingsAfterDeletion` through core Scene | Adds gesture-based eraser with one history transaction and whole-group/caption-safe deletion |
| `native/complexElbow.ts` | `@excalidraw/element`: `LinearElementEditor.getSegmentMidPoint`, `moveFixedSegment`, `deleteFixedSegment` | Core-owned complex elbow segment dragging/locking and Alt+click release, validating orthogonal routing and reciprocal imported links |
| `native/lines.ts` | `@excalidraw/element`: `LinearElementEditor`, `newElementWith` (via adapter) | Safe open linear vertices (2–128 points) use official point geometry, movement and midpoint insertion/deletion; unbound elbow endpoints expose separate route-aware handles using original core algorithms |
| `native/bindings.ts` | `@excalidraw/element`: `LinearElementEditor`, `intersectElementWithLineSegment`, `getGlobalFixedPointForBindableElement`, core bind/unbind via adapter; `@excalidraw/math`: `pointRotateRads`, `pointFrom` | Both safe two-point `inside` arrows and shared-target elbow `orbit` links use original reciprocal binding operations; orbit cases validate closed multi-arrow components before core rerouting |
| `native/coreAdapter.ts` | `@excalidraw/element`: `Scene`, `newElementWith`, `dragSelectedElements`, `resizeSingleElement`, `resizeMultipleElements`, `transformElements`, `updateElbowArrowPoints`, `validateElbowPoints`, `LinearElementEditor` geometry/point editing, `bindBindingElement`, `unbindBindingElement`, `fixBindingsAfterDeletion`, text measurement limits | Isolated core transforms for boxes, mixed box/two-point-linear/uncropped-image groups, standard line/arrow endpoints, safe unbound elbow conversion/rerouting and reciprocal simple-arrow bindings; preserves scene metadata and unrelated elements |
| `native/renderCore.ts` | `@excalidraw/element`: `ShapeCache.generateElementShape`, `getElementAbsoluteCoords`, `paintTextElementOnCanvas`, `paintImageElementOnCanvas` | Core-generated RoughJS drawables and original pressure-sensitive freehand SVG outlines, including round corners, stroke styles and arrowheads, rendered by the native Svelte canvas with the original rotation center |
| `native/imageCrop.ts` | `@excalidraw/element`: `getUncroppedImageElement`, `cropElement`; `@excalidraw/math`: `pointRotateRads` | Native center-crop and crop reset actions using original crop/source rectangle/rotated geometry |
| `native/viewport.ts` | `@excalidraw/element`: `getCommonBounds`; `@excalidraw/excalidraw` (public export): `zoomToFitBounds` | Svelte commands fit all / selected elements via original bounds and zoom algorithm; only pixel/scene scroll conversion belongs to the host |
| `native/zOrder.ts` | `CoreEditorSession.previewReorderDocument` owns original `moveOneLeft/Right`, `moveAllLeft/Right` | Svelte exposes eligibility checks only; order, fractional index updates and immutable adoption belong to the core |
| `native/layout.ts` | `CoreEditorSession.previewLayoutDocument` owns original `alignElements` and `distributeElements` | Svelte exposes safe-selection eligibility and counts only; core handles the full geometry transaction |
| `native/history.ts` | `@excalidraw/element`: `ElementsDelta.calculate`, `ElementsDelta.inverse`, `ElementsDelta.applyTo`, `validateFractionalIndices` | Core delta-based undo/redo for valid same-identity edits with original binding reconciliation and revision semantics; snapshots remain fallback for insertion, deletion, reordering and imported incompatibilities |
| `native/ordering.ts` | `CoreEditorSession.commit` and `indexCoreInsertedElements` reuse original `syncInvalidIndicesImmutable` | Compatibility re-export for existing tests; insertion indexing is owned by the shared document lifecycle |
| `native/textStyles.ts` | `@excalidraw/element`: `redrawTextBoundingBox`, `getTextAnchorRatios`, `Scene` via adapter; `@excalidraw/common`: `getLineHeight` | Standalone text and validated reciprocal box captions use original font metrics, wrapping and container resize; imported/rotated/complex bindings remain guarded |
| `native/styles.ts` | `@excalidraw/element`: `newElementWith` via `updateNativeElement` | Native Svelte style controls for safe independent shapes/text/images: core versioning for fill/stroke/opacity and supported arrowheads; grouped/bound/imported unsafe elements stay read-only |
| `native/complexCaptions.ts` | `@excalidraw/element`: `redrawTextBoundingBox`, `updateBoundElements`, `normalizeText`, bound-text max sizes | Edits captions on closed box/text/arrow groups through original text reflow and arrow rerouting, while verifying target and group invariants |
| `native/boundText.ts` | `@excalidraw/element`: `computeBoundTextPosition`, `computeContainerDimensionForBoundText`, `getBoundTextMaxWidth`, `getBoundTextMaxHeight`, `measureText`, `wrapText`, `normalizeText` | Reciprocal text placement and dimension constraints |

The conservative, whole-group and reciprocal-single-label checks are
**compatibility policy**, not substitutes for Excalidraw's geometry.
They reject edits we cannot yet model safely.

New elements are now assigned fractional indices through the original
`syncInvalidIndicesImmutable` implementation, invoked only on Svelte insertion
commits. Existing valid keys and object identities are preserved; legacy
invalid keys may be repaired when inserted elements require normalization.
`duplicateElement` still supplies identity, deep copy, nested ancestry IDs, seed and
timestamps, and original `fixDuplicatedBindingsAfterDuplication` owns reciprocal
label links. Full document-order reconciliation and history parity remain open.

For native hit-testing the adapter passes
`overrideShouldTestInside: true`: its selection UI currently allows
clicking inside transparent shapes, whereas Excalidraw's default selection
semantics may select only the outline. This is a deliberate UI distinction
until the entire interaction policy is ported.

Native property controls now use a guarded immutable `newElementWith` path
for independent elements, with no homegrown shape geometry. The current
panel exposes stroke/fill colors, fill styles, stroke width, dash style,
roughness, roundness, opacity and supported tips on both ends of simple arrows. The core remains
responsible for every visual stroke/arrowhead. Linked arrows, bound text,
groups and frames are deliberately excluded from style changes pending
correct multi-element semantics. Regression fixtures are authored but not run.

The Svelte app now exposes PNG and SVG export through Excalidraw's
original `exportScene` API, imported on demand without mounting a React
editor. It retains core image loading, fonts, text, frames, clipping and
optional embedded scene metadata. This is distinct from the native canvas
preview, so export correctness does not depend on duplicate Svelte
rendering code. Build and tests remain unexecuted.

Native Svelte exposes four z-order operations via the original
`packages/element/src/zindex.ts` functions. They run in a private core
Scene with a validated, independent selection; the adapter adopts changed
fractional indices and array order without modifying the input scene.
Unsupported grouped, bound and corrupt imported selections remain outside
this initial editing scope. Regression fixtures are written but not run.

Svelte now offers font family, font size and text alignment for independent
unrotated auto-resizing text and validated reciprocal captions. Font metrics,
wrapping and resizing of labeled containers are delegated to the original
`redrawTextBoundingBox` and `Scene.mutateElement`, without a second layout
engine. Unsupported arrow-bound, rotated, grouped and fixed-size text remains
read-only until the original full text interaction path is adapted. Fixtures
are written but not run; no build/CI performed.

Native canvas now supports fitting all supported visible objects or the
current selection to the viewport via core `getCommonBounds` and
`zoomToFitBounds`. Svelte only converts pixel pan to/from Excalidraw's
scene-space scroll; the original viewport code owns bounds, zoom limits and
centering. Zoom fitting does not modify document state or undo history.
Fixtures were authored but not executed.

Svelte now exposes a crop-reset action for validated independent image
elements. It reuses the original `getUncroppedImageElement` and the common
`newElementWith` update path; no image positioning algorithm was copied.
Interactive crop handles and cropping arbitrary imported images still need
the original editor interaction lifecycle. The 80%-center-crop action now
calls original `cropElement` with decoded image dimensions. Fixture scenarios were authored
but not run.

Svelte history now captures Excalidraw's original `ElementsDelta` for
reversible, validated edits to existing elements with unchanged IDs and
fractional indices. It replays the core delta (including its binding repair)
on private copies, compares resulting element data against the known
snapshot, and only adopts it when the result is equivalent. Snapshot history
still safely handles insertions, deletions, z-order changes, malformed legacy
scenes, appState, binary files, and unknown extension fields. Pointer gestures
store their latest preview scene so the final transaction does not depend on
reactive prop timing. This is **partial history reuse**, not full parity
with React's Store and History. Tests/CI are not run.

Native Svelte now exposes all six Excalidraw alignment directions and
horizontal/vertical equal-gap distribution. The actions call the original
`alignElements` and `distributeElements` inside an isolated `Scene`.
The adapter also recognizes complete safe nested groups as one logical item
and reciprocal single-label boxes, using the original selectedGroupIds
semantics. Partial groups, foreign bindings and nested groups remain read-only.
Fixtures are authored but not executed.

Visible native resize/rotation marker positions and picking now use the
original `getTransformHandles` at the current canvas zoom. The prior
hand-calculated opposite-corner anchors are retained only for the guarded
cropped-raster fallback geometry. Fixtures authored but not executed.

The native layer controls can now move a complete validated flat group or
single reciprocal captioned box as one logical unit, using the original
`moveOneLeft`, `moveOneRight`, `moveAllLeft` and `moveAllRight`.
The UI rejects partial groups and non-contiguous legacy group ranges,
leaving them untouched for the full editor. Tests were authored but not run.

Whole linked-arrow groups can now be duplicated through Excalidraw's
`duplicateElement` and `fixDuplicatedBindingsAfterDuplication`; the
adapter revalidates the copied component before adopting it. Layer
reordering also accepts whole verified nested and linked groups.
Fixtures are present but unexecuted.

Validated closed groups may now carry a box caption and reciprocal arrow
links on the same box. `nativeReciprocalCaption` validates mixed
box/text/arrow relationships without weakening the guarded single-label
editor, and original core binding functions can now attach new arrows to
already-captioned safe boxes. The native adapter includes the caption as an internal
group member during grouping, duplication and deletion, while the original
core still owns movement and binding mutations. The one-label-only native editor remains guarded, but complete composite
groups now have a separate double-click text-edit action that delegates
caption measurement, box resize and arrow-point updates to the original
`redrawTextBoundingBox` and `updateBoundElements`. Unsupported empty-text
deletion and partial imported graphs remain no-ops. No separate text layout code is introduced.

Complete simple two-point arrow/box binding graphs can now be grouped and
dragged via Excalidraw's original `dragSelectedElements`. Svelte validates
the reciprocal relationship and keeps all referenced shapes within the
selection. Orphan, partial, foreign and mixed box-caption-arrow graphs still
fail closed. No independent routing or fixed-point geometry was added.

Whole nested groups made of boxes, unbound simple lines/arrows, image
rasters and reciprocal captions now expose resize/rotation handles. Their
geometry is delegated to Excalidraw's original `resizeMultipleElements`
and `transformElements`, followed by full ancestry and caption checks.
Complete **simple** arrow/box binding groups can now be resized and rotated by
the original multi-element transform algorithms, with postcondition checks on
group ancestry, reciprocal links, captions and untouched external elements.
Also includes groups with a single-ended simple bound arrow. Malformed
imports, linked elbows and partially selected graphs still fail
closed.
The safe-group guard also supports multiple connected simple arrows
sharing the same target when all reciprocal links remain inside the group.

Nested native groups can now be selected as complete outer units, duplicated, moved,
deleted, wrapped in a higher-level group, and ungrouped one outer level at a
time. Validation checks every member's ancestry, including reciprocal labels,
rejects malformed cross-parent references and singleton inner groups, and
delegates group-ID changes to Excalidraw's own `addToGroup` and
`removeFromSelectedGroups`. Individual editing inside nested groups still
requires the original group-editing interaction model; Svelte intentionally
selects only whole outer groups. Fixtures authored, not run.

Inside an active nested group-editing scope, single independent children
also expose native style and standalone typography controls. Property
mutations use original `newElementWith` and `redrawTextBoundingBox`, while
linked arrows, grouped labels and partially edited child groups retain
their conservative read-only restrictions.

Single inner-group boxes now expose the original `getTransformHandles`
geometry and can resize/rotate using `transformElements` in a separate
Scene transaction. Bound arrows and captions update via core, and every
group and reference is checked before results are accepted.

Double-clicking into a whole group now enters its original
`editingGroupId` hierarchy: immediate child groups remain atomic until
entered, while direct children can be selected and moved individually.
Escape or the toolbar button exits one level and restores parent selection.
Movement is still delegated to `dragSelectedElements` and the original
binding update logic, with closed-group revalidation. Transform handles for
individual bound/grouped children need a separate safe core bridge.

A native "Исправить связи" action now detects a limited, common imported
inconsistency: an ordinary arrow has a valid inside-binding to a box, but
that box lacks the corresponding reverse arrow reference. The original
`bindBindingElement` rebuilds the reciprocal links in one undoable core
transaction. Complex imports are never silently normalized; repair is an
explicit action and is rejected if any unrelated object changes.

The native editor now exposes interior segment handles for validated complex
orthogonal elbows (including imported fixedSegments and bound labels).
Dragging calls original `LinearElementEditor.moveFixedSegment`, and
Alt+click releases a fixed segment via `deleteFixedSegment`. Orphaned,
non-orthogonal and nonreciprocal imported data remain unchanged.

Svelte now has a gesture eraser. The editor collects native hit-tested
logical units, delegates actual deletion and binding cleanup to the original
core, and commits a whole stroke as one undo step. Invalid imported
relationships remain unchanged, rather than silently losing half their links.

The new "Угловая" drawing tool now routes freshly drawn two-point arrows
with Excalidraw's `updateElbowArrowPoints` conversion instead of a custom
orthogonal path generator. Existing ordinary arrows keep their own tool.

Frame drawing, wrapping selection and unwrapping now use original
`newFrameElement`, `getElementsInNewFrame`,
`addElementsToFrame` and `removeAllElementsFromFrame`. Moving a frame
delegates to original `dragSelectedElements`, which moves its children.
Frame naming is also editable through original `newElementWith`.
Ctrl+C/Ctrl+X/Ctrl+V on one selected native frame also preserve the
frame and its children. Clipboard extraction now uses newly created IDs,
because the original core inserts frame copies adjacent to originals.
Cut uses the original reciprocal-binding deletion lifecycle to remove the
whole copied frame subtree as a single undoable transaction.

Ctrl+D on a selected native frame now calls the original
`duplicateElements` instead of copying the frame alone. Children,
bound captions, nested group IDs, inside-frame arrow target mappings and
fractional ordering are recalculated by the original core. Imported
frame graphs with foreign edges remain guarded.

Single independent framed children are now selectable and movable without
detaching frame metadata. On pointer-up, an unbound individual root is
captured or released using the original frame hit-test and membership
algorithms. The entire drag and frame transfer share one undo transaction.
Partial groups and linked-arrow graph transfers remain unsupported.

Frame movement now passes through an additional source-level guard: the
original `dragSelectedElements` moves the frame and children, while Svelte
verifies that child membership, ancestry, captions, arrow target IDs and
external elements remain unchanged. Malformed partial framed groups fail
closed.

Native frames can now resize via original core corner handles, subject
to the strict condition that the original Excalidraw
`getElementsInResizingFrame` computes exactly the same children after the
gesture. Frames cannot be rotated; automatic adoption/expulsion of children
during resize still requires a full React-equivalent frame controller. The Svelte
canvas draws a lightweight frame outline, not its own membership engine.

The explicit "Исправить связи" action now also recognizes valid imported
orbit elbow bindings that lack the reverse box reference. The original
`bindBindingElement` restores the binding and triggers the original
orthogonal router; unsupported imports are never silently rewritten.
Both inside and orbit repair paths use one undo step for a click.

Lasso selection now calls the original React editor's pure polygon
selection function `getLassoSelectedElementIds`, with its original
contour, group and frame clipping rules. The Svelte pointer adapter only
records a world-space path and draws the preview; users can toggle
contain/overlap mode and Shift-add to selection.

The Svelte laser pointer now wraps Excalidraw's original
`@excalidraw/laser-pointer` stroke engine. The non-persistent trace
is rendered in canvas and disappears after release; it never modifies
the scene or the Undo stack. Collaborative laser streams and full
fade animation still belong to the React experience.

## Still custom: do not mistake these for parity

| Area | Existing core | Why not swapped wholesale yet |
| --- | --- | --- |
| Remaining complex arrow lifecycle (`native/bindings.ts`) | `packages/element/src/binding.ts`, `packages/element/src/elbowArrow.ts` | Isolated native elbow arrows now use `orbit` attachment, detachment and core rerouting on target translation, in addition to simple non-elbow `inside` bindings. Elbow fixed segments, mixed `inside`/`orbit` arrow references on one box, bound labels, grouping, mixed routes and arbitrary imported bindings still need parity. |
| Remaining resize and rotation | `packages/element/src/resizeElements.ts` | `resizeSingleElement`/`transformElements` now handle boxes, reciprocal text and uncropped embedded images; `resizeMultipleElements` handles flat groups of boxes, reciprocal captions, simple unbound two-point lines/arrows and uncropped embedded raster images. Cropped images, routed/bound linear groups, frames and unsupported imports still need parity work. |
| Drag interaction completeness | `packages/element/src/dragElements.ts`: `dragSelectedElements` | Basic native movement now delegates to this original engine with an isolated synthetic original-elements pointer snapshot; grid snapping, modifiers, nested frame interactions and the full React pointer state have not been ported. |
| Full selection semantics | `packages/element/src/selection.ts`, `packages/element/src/bounds.ts` | Marquee geometry now uses `elementsOverlappingBBox`; selection state, nested groups, locked elements and frames still need a real Svelte state adapter. |
| Undo/redo | `packages/element/src/store.ts` plus the original editor's history | The current snapshot history is intentionally independent, not granular Excalidraw history. |
| Rendering | `packages/element/src/shape.ts`, `renderElement.ts`, `packages/excalidraw/scene` | Boxes, lines, arrows and pressure-sensitive freehand now draw directly from core `ShapeCache` geometry; image placeholders, frames and selection overlays still need parity with the original renderer. |

## Required next refactor (before claiming parity)

1. Validate the already integrated `withNativeCoreScene` paths (deletion,
   dragging, resizing, rotating, simple arrow creation/reconnection) against
   the React editor with actual executed parity tests.
2. Extend the guarded `orbit` elbow path to fixed segments, mixed-mode
   bindings and bound labels, then address cropped raster and complex routed
   or externally linked group transforms after cross-editor parity tests.
3. Extend core fractional-index reconciliation beyond insertion and adopt
   original document-order and history transaction semantics.
4. Reuse the official rendering and hit-test pipeline where possible; test
   rounded corners, elbow arrows, bound arrow labels, cropped images and frames.
5. Add roundtrip/behavior parity fixtures with the React editor **and run them**
   in an environment that has the repository dependencies. No CI or local
   package test result is claimed by this audit.

### Latest native core integrations

The Svelte selection move path now invokes `dragSelectedElements` with the
original-elements snapshot extracted from an isolated `Scene`. The official
drag implementation updates reciprocal arrow geometry and bound text as
appropriate; Svelte keeps its strict editable-selection policy and the
explicit label layout reconciliation. Independent and singly labeled native boxes now use core resize, preserving
native minimum-size rules. Uncropped embedded raster images use core resize
and rotation as well; cropped rasters still retain guarded native geometry.

For a *complete* flat group of plain rectangles, ellipses and diamonds,
uniform corner resizing now invokes Excalidraw's `resizeMultipleElements`,
and rotation invokes its `transformElements` with the original
`"rotation"` handle. These operations run on an isolated `Scene`, not the
Svelte editor's source objects. They refuse partial groups, orphaned external
bindings, locked members, frames and other unsupported imported geometry.
Grouped captions now use the core transform together with their containers.
Groups with cropped images, routed arrows and externally linked linear
members still use guarded native transforms until cross-editor parity
fixtures can run.

Native single-box resize and rotation now also use Excalidraw's
`resizeSingleElement` / `transformElements` for an intact reciprocal
rectangle/ellipse/diamond + one text label. The core's
`handleBindTextResize` path owns label wrapping and position. The adapter
accepts a transaction only if the original label ID, container link,
unwrapped text and calculated width/height constraints survive. Foreign
reverse references, orphan labels, arrow bindings and invalid geometry stay
read-only. A failed postcondition returns the exact original scene.

Flat groups of boxes **with one valid reciprocal caption per container**
now use original Excalidraw `resizeMultipleElements` and
`transformElements`. The core scales caption font sizes, rewraps text and
rotates each bound caption as part of the same `Scene` transaction. A strict
preflight guard confirms complete group membership (including every label),
one-to-one forward/reverse text links and no external arrows or orphan
references. A postflight check rejects the entire transaction if text,
font/angle, original group IDs, fitted bounds or unrelated elements change
unexpectedly. The original snapshot is returned unchanged on rejection.
Group text resize/rotation tests have been added but **not executed**.

Simple arrow creation and endpoint reconnection now share
`bindAndAnchorNativeArrowEndpoint` in `native/coreAdapter.ts`. Binding
and unbinding use Excalidraw's `bindBindingElement` /
`unbindBindingElement` and local point motion uses
`LinearElementEditor.movePoints` in an isolated `Scene`.
Core-normalized fixed points are reapplied to the endpoint to avoid a
subsequent anchor jump. Native hit-testing still chooses supported boxes
and rejects complex imports, missing/duplicate reverse references, external
bindings, non-finite pointers and self-connections. The adapter treats an
empty reverse list as `null` for the native scene format; disconnecting
the last binding leaves an ordinary editable unbound arrow.
New fixtures cover third-target reattachment, same-target deduplication,
last-end detach, no-op gestures, link integrity and undo snapshots. **They
have not been executed.**

Native two-point unbound lines and arrows now delegate endpoint edits
to Excalidraw's `LinearElementEditor.movePoints` in a private `Scene`.
The original normalization method first handles reverse-direction input with
nonzero first local points. After a move, the adapter checks that the dragged
endpoint hit the pointer and the opposite endpoint did not drift, then uses
`newElementWith` to create a single versioned immutable update. Polygon
lines, bound/complex arrows and nonfinite imported paths are refused.

Uncropped embedded raster images now use core `resizeSingleElement` with
the official aspect-ratio pointer projection, and `transformElements` for
rotation. The native no-flip/minimum-size policy is retained. Preflight
checks require a valid local raster, finite positive geometry, no crop and
no foreign links. Postflight checks preserve binary records, source file ID,
flip scale, crop, original aspect ratio and unrelated element identity.
Cropped images intentionally retain the restricted legacy transform path.
Regression fixtures for rotated/reversed line edits and uncropped raster
resize/rotation have been authored **but not executed**.

The Svelte canvas now displays draggable vertex handles for every point
of a selected safe open line or non-elbow arrow, not only its two endpoints.
`native/lines.ts` exposes indexed `linearPointLocations`,
`pickLinearPoint` and `updateLinearPoint` APIs; the native pointer gesture
stores the exact vertex index alongside the existing linked-arrow endpoint
mode. `coreAdapter.ts` uses original Excalidraw point normalization,
`createPointAt` and `movePoints`, then checks in global coordinates that
the dragged vertex reached the pointer and *all other vertices* stayed put.
One immutable `newElementWith` update applies the accepted geometry.
Unsupported polygon/linked/elbow/grouped paths, more than 128 points,
nonfinite geometry and external orphan references remain uneditable.
Regression fixtures for middle-vertex motion, reversed/rotated arrows,
out-of-range indices, imports, metadata and Undo/Redo have been added
**without executing tests or CI**.

Native polyline topology editing now also reuses the original
`LinearElementEditor.addMidpoint` / `deletePoints` methods. The
`coreAdapter.ts` bridge supplies only the minimal React editor state
fields those methods inspect; all mutations occur on a private `Scene`.
The official `getSegmentMidPoint` supplies each segment marker's world
position. An Alt-click on the selected line's midpoint marker inserts one
vertex; Alt-click on an internal vertex deletes it. The Svelte toolbar
shows the shortcut when an eligible line/arrow is selected.
Every surviving world-space vertex, the element type, foreign object
identity, metadata and the 2–128-point limit are checked before adopting a
mutation. First and last vertices cannot be deleted. Unsupported polygon,
bound, grouped, elbow and malformed imported paths remain read-only.
Regression fixtures for insertion, deletion, rotation, undo/redo, no-op
gestures and corrupt imports were authored **without execution**.

The native Svelte editor now offers **core-routed unbound elbow arrows**.
A toolbar button converts a selected eligible two-point arrow to an elbow
path. It mirrors Excalidraw's arrow-type action by retaining the global
endpoints, clearing roundness, resetting rotation, and invoking the original
`updateElbowArrowPoints` route engine instead of constructing bends.
Selected elbow arrows expose only their two endpoint markers; dragging
them through `LinearElementEditor.movePoints` triggers the same core
router via `Scene.mutateElement`. The input and output are checked for
finite, orthogonal segments, preserved endpoints and metadata, no mutated
foreign elements, and the absence of orphan references. This path
deliberately excludes bindings (which require orbit semantics), fixed
segments, labels, nested groups, locked elements and complex imports.
Conversion, route drag, roundtrip, Undo/Redo and unsafe-import regression
fixtures are written **but not executed**.

Native elbow endpoint drags can now acquire or release **real
`orbit` bindings** to standalone rectangles, ellipses and diamonds. The
binding guard checks source and destination reciprocals (including original
`boundElements` references), orthogonal segments, finite normalized fixed
points, locked/grouped/frame state, and all external references. Unlike
ordinary `inside` attachments, the adapter delegates snapping and
fixed-point computation to core `bindBindingElement` in orbit mode; it
uses `unbindBindingElement` for detachment and `Scene.mutateElement` with
`updateElbowArrowPoints` for recalculating the route. No hand-made orbit
ratios or bend points are committed.

The Svelte selection UI recognizes valid orbit endpoints, and ordinary
core `dragSelectedElements` moves a linked box and invokes the original
`updateBoundElements` flow for its arrow. A postflight check rejects
transactions that lose any recognized reciprocal elbow relationship.
Resizing/rotating an orbit-linked box is intentionally disabled pending
cross-editor parity. The safe policy permits up to 16 validated orbit-arrow
references per target and **no other box labels, inside-mode links, pinned
segments or foreign references**. It does not claim general elbow-arrow
parity. Regression fixtures cover
connection, retargeting, disconnection, target movement, deletion, undo/redo
and invalid imports, **written but not executed**.

A box may now serve as an **orbit target for multiple routed elbows**
without replacing its existing reciprocal arrow references. The native
binding guard walks the connected component of shared targets and arrows
iteratively (without recursively invoking `isSafeBoundBox`), validating
every forward `orbit` endpoint, every reverse `boundElements` entry,
unique references, orthogonal unlocked arrows, ungrouped targets, and
absence of orphan/foreign text or arrow references. Core
`bindBindingElement`, `unbindBindingElement` and `dragSelectedElements`
still own attachment, detachment and rerouting; no native bend geometry
was added. A max of 16 orbit references per box keeps this initial
support conservative. Existing captions, ordinary `inside` bindings,
fixed segments and malformed imports remain excluded. Regression
fixtures for two arrows sharing a box, dragging, rerouting, selective
retargeting/deletion, undo/redo, JSON roundtrip, duplicate reverse IDs
and malformed siblings were authored **without executing tests**.

Native flat-group scaling and rotation now also delegate **mixed boxes and
unbound two-point lines/arrows** to `resizeMultipleElements` and
`transformElements` in the same private Excalidraw `Scene`. The original
`rescalePointsInElement` and group rotation path own the local linear points;
the Svelte layer no longer hand-scales those points in this safe subset.
Group selection must be complete, with normalized linear extents, no
`fixedSegments`, no elbow or polygon paths, no external bindings, and only
fully reciprocal caption links. The postcondition checks that linear point
ratios and endpoint order survive a uniform scale, arrowhead metadata is
retained, reciprocal labels remain fitted, and foreign elements are unchanged.
Existing images and unsupported/complex group members stay on the guarded
legacy transform path. Regression fixtures cover mixed-group resize/rotate,
reversed linear paths, box captions, undo/redo and orphan imported bindings.
**These tests are authored but have not been executed.**

Mixed flat groups of **uncropped embedded raster images** and eligible
boxes/straight arrows now also invoke the original group
`resizeMultipleElements` / `transformElements` algorithms in the
isolated Excalidraw `Scene`. This reuses the same raster checks as the
single-image adapter, permitting a complete one-level group but rejecting
missing/remote file data, invalid flip scale, crop metadata, locks,
frames and any orphan or foreign bindings. The postcondition explicitly
checks file ID, status, null crop, unchanged flip signs, aspect ratio,
custom data, group membership and unchanged unrelated elements. Images
with non-null crop deliberately stay on the guarded legacy path; their
natural-dimension coordinates are never rewritten by the core group
adapter. Regression fixtures cover mixed image/box/reversed-arrow
resize, image+bound-caption rotation, cropped legacy fallback, malformed
flip imports, external orphan links, file preservation, scene roundtrip
and Undo/Redo. **The tests have been authored but not executed.**

The clipboard's maximum element count is shared between copy and paste, so
cutting 1001 or more elements no longer deletes content that cannot be pasted
back. A regression fixture covers this destructive-mismatch case.

**None of the newly authored tests or CI workflows have been executed.**
These imports and parity checks must be validated before release.

Native Svelte rendering of rectangles, ellipses, diamonds, lines and arrows
now draws the **original Excalidraw ShapeCache drawables** using the
same local-coordinate transform and absolute center as the core renderer.
This removes the native duplicate RoughJS geometry and the one-off arrowhead
formula. Core owns rounded corners, seed/roughness, dashed/dotted strokes,
curved/routed line shapes and supported start/end arrowhead variants.
Freehand now also uses the core SVG fill path and perfect-freehand outline,
including pressure-sensitive strokes and closed-loop rough fills. Text,
images, clipping and interaction overlays remain on native paths. **No tests, build or CI were executed.**

Text painting is now shared with the original `renderElement.ts` code:
`paintTextElementOnCanvas` was extracted without changing its glyph,
multiline, baseline, text-alignment or RTL behavior. The Svelte adapter
provides only the scene transform for standalone text and validated
reciprocal box captions. The former native `paintNativeText` is no
longer used by `NativeEditor.svelte`; existing compatibility helpers
are retained for now. No tests or build were executed.

Embedded supported raster painting now calls the extracted `paintImageElementOnCanvas`
directly from the original `renderElement.ts` implementation. This retains
the core crop source rectangle, optional image roundness clipping and
theme-aware image drawing. Svelte only supplies the current decoded raster
and the same position/flip/angle transform that the React export path uses.
Missing or loading images still use the native dashed placeholder. The
legacy `paintNativeImage` remains exported for compatibility tests but is
no longer called by `NativeEditor.svelte`. No tests/build/CI executed.

### Core Scene mutation isolation

A temporary `Scene` created from Svelte's JSON snapshot always invokes
`syncInvalidIndices`, which may regenerate fractional indices and bump
versions even without a user action. `withNativeCoreScene` records the
post-construction version baseline and imports **only actual subsequent
mutations**, normalizes their version delta to the original, and keeps
original indices, ordering, and unrelated object identities. Unchanged
transactions return the identical source scene reference. Tests cover these
invariants, but have not yet been executed.

React components must stay in the lazy fallback until their UI and state
counterparts are replaced. A function's TypeScript type import from
`@excalidraw/excalidraw/types` does not necessarily imply a React runtime
dependency, but a runtime `Scene`/`App` requirement does demand proper
adapter design rather than blind substitution.

- Native WYSIWYG now latches the original core wrap transition for the editing session, including new and endpoint-bound text; shortening text or resizing the viewport does not revert fixed-width mode. Shared layout adapter and regression fixture; stale caption previews are rejected before rendering. Tests/build not run in this session.
