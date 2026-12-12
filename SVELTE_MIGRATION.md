# Svelte 5 migration strategy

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


## Atomic stacking for complex binding graphs — 2026-12-10

- Both hosts now raise a complete arrow/caption/sibling-group stacking unit over the complete target unit within the common group scope. Frame membership is never changed by ordering; a framed child does not escape clipping and an external arrow can move over an entire target frame. Locked or noncontiguous moving units are rejected. Fractional indices are synchronized by the original core, and native adoption verifies the exact planned permutation and unchanged geometry.
- Removed remaining UI/draft vertex-count caps for ordinary lines and arrows. Added source-level stacking fixtures. Runtime acceptance not executed.

## Complex endpoint and caption selection — 2026-12-10

- Removed the Svelte session's arbitrary 128-vertex editing cap and blanket same-target elbow rejection. Existing core routing and graph checks remain authoritative; shared reciprocal binding records are preserved when either endpoint detaches. Graph defect detection now also rejects newly introduced non-bindable targets and malformed binding data.
- Picking resolves reciprocal captions via their owners at the caption's render position, and respects every enclosing frame when selecting clipped geometry. Added regression fixtures. Runtime/build/test acceptance remains outstanding.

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

## Current implementation (draft, verification deferred)

The Svelte host at `examples/with-svelte` now integrates the original
Excalidraw Scene, typed AppState, geometry, binding, text, history, static
renderer, file formats, library merging, encryption, room reconciliation,
Firebase scene/file storage and backend snapshot sharing. This is a migration
of domain operations, not a second geometry engine. The original React editor
and production entry point are preserved until parity is established.

| Area | Implemented | Remaining / not verified |
| --- | --- | --- |
| Shared core | Persistent controller/session; drag/resize/group/delete/order/layout/duplicate/style/typography/caption/crop commands; shared Select All eligibility, original grid action and extracted original action dispatcher | 78 shared actions and 14 host/history adapters; remaining specialized gesture and graph integration |
| Rendering | Original static and interactive renderers, separate canvases, frame-batched rendering, shared selection/handle/cursor paint | Remaining guarded native gesture handles, full object snapping parity, full embed/SVG and uncommon element editing, visual parity |
| Editing | Shapes, groups, arrows, captions, frames, eraser/lasso/laser, native clipboard, library, touch pinch, grid snapping and interactive raster crop (resize, pan, uncrop sides) | Multi-vertex drag, click-built paths, typed/drag numeric stats and supported midpoint/endpoint binding implemented; full selection/keyboard/stylus/tool behavior, arbitrary imported graph editing and remaining complex multi-point binding cases remain |
| Files | JSON and embedded PNG/SVG scene import, PNG/SVG export, active-file Save/Save As using original browser filesystem, original clipboard interoperability for supported graphs | Legacy/malformed documents and cross-editor round-trip acceptance |
| History | Offline ElementsDelta replay for insert/delete/reorder with shared private element snapshots and safe fallback; room sessions use original Store and History with peer baseline synchronization and independent gesture cancellation | Concurrent edits, insert/delete/reorder, redo after peer edits and reconnect acceptance; consolidate offline history |
| App | IndexedDB workspace and conservative one-time same-origin migration of original drawings, images, library and theme; original locale loader, persistent language choice, context menu, modal focus containment, responsive panels, native library panel and PWA configuration | Older/invalid storage recovery, remaining host labels, RTL, install/file handler/share-target parity, accessibility, production deployment |
| Collaboration | Original encrypted wire protocol, reconciliation, Firebase scene/file persistence, room links, original cursor/selection paint, snapshot backend; coalesced publishing and stale-connection guards | Presence/idle/follow/viewport and guarded reversible wrap wired; reconnect image retry and identity-preserving reconciliation implemented; conflict and two-client verification remain |
| React removal | Headless package entry and original renderer/data operations without mounting React editor; opt-in eager dependency boundary guard | Remove all transitive React runtime and fallback dependencies only after parity; original production app remains React |

## Architecture

- `packages/element/src/EditorController.ts` and `EditorSession.ts`: framework-independent scene, AppState and document command boundary.
- `packages/excalidraw/headless.ts`: headless export surface for the existing rendering, restoration, viewport, library, serialization and collaboration functions. It is not yet a guarantee of zero transitive React imports.
- `packages/excalidraw/data/collaboration.ts`: shared original room formats, encryption wrappers and reconciliation.
- `excalidraw-app/data/firebase.ts`, `FileManager.ts`, `storageConstants.ts` and `data/index.ts`: shared original encrypted backend services; the React application continues using them.
- `examples/with-svelte/src/native/room.ts`: Svelte room lifecycle adapter, private workspace isolation, commit-only publishing and version/tombstone handling.
- `examples/with-svelte/src/native/workspaceStorage.ts`: isolated IndexedDB workspace with revision protection and read-only legacy data migration. Existing React storage is never cleared. Missing images, malformed data or concurrent changes abort migration; an existing native workspace is never overwritten.
- `packages/element/src/History.ts`: original History/HistoryDelta shared by React and native collaborative sessions; offline CoreEditorHistory remains separate.
- `packages/excalidraw/i18nCore.ts`: shared locale loader and translation function without Jotai, React hook remains in i18n.ts.
- `packages/excalidraw/actions/managerCore.ts`: original action execution and key dispatch without JSX; React extends it for panel rendering. The native host registers shared actions and explicit browser/history adapters; full action and panel parity is still outstanding.
- `examples/with-svelte/src/ExcalidrawEditor.svelte`: lazy React compatibility fallback.

See [SVELTE_CORE_REUSE_AUDIT.md](./SVELTE_CORE_REUSE_AUDIT.md) for the detailed reuse inventory.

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

## Continuation from 8fd9a795 (historical implementation status)

- Point editing applies a selected set of vertex positions through one original
  LinearElementEditor.movePoints operation; validated stationary points,
  immutable gesture baseline, one history entry, and cancellation are retained.
- Click-built lines and arrows hold an isolated draft until finalize. Hover
  previews are never persisted or published. Original path closure/polygon
  validity is shared with the React finalize action. Multi-point arrow bindings,
  arbitrary imported graph edits and full original gesture parity remain open.
- Room roster, idle/away state and follow/unfollow use the original encrypted
  protocol and follow room. Native viewport bounds and fitting reuse core
  geometry. Disconnect, teardown, local navigation and missing peers clear
  follow state; full two-client/reconnect/history interoperability is unverified.
- Active browser file handles survive MIME normalization. Native Open, Save and
  Save As use the original filesystem wrapper and original image re-save path.
  Active handles are not persisted; private workspace handles are not reused
  for room exports. Fallback and production entry point are preserved.
- Native selection links use the original element/group link generator and
  parser, and shared viewport fitting. Local navigation resolves only the
  current document URL; other documents remain external links. Missing targets
  report the original localized error. Full link-picker and canvas link UI
  parity still remain.
- No tests, builds, typecheck or CI were manually run. The current branch is
  still a migration draft, not a feature-equivalent replacement. Original
  editable stats, UI/dialog and localization parity, embeds and full canvas link UI,
  midpoint snapping, collaborative wrap, complex linked operations, runtime
  React dependency elimination, performance and acceptance remain open.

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

## Continuation from 59383ae (not acceptance)

The native room history now records local durable increments with the original
Store and History; receiving peer updates advances the baseline and cancels
stale previews without clearing the undo/redo stacks. Room files and metadata
are retained when applying a local history delta. Publication is coalesced and
async room work checks the connection generation.

The static canvas is independent of cursor-only updates and pointer rendering is
scheduled once per animation frame. Original selection borders and collaborator
cursors are shared; remaining overlay handles, text editing, drag/resize/arrow
gestures and selection behavior still need the complete original pipeline.
Controller transactions still clone scene data, so large-scene performance is
not established.

No compatibility fallback or production React entry point has been removed.
The current work does not establish feature parity or a React-free bundle.
The new collaborative-history regression fixture is added but not executed.

## Continuation from 26ae49d (implementation only)

- Native grid preference uses the original action and drag/drawing geometry.
  Grid is not captured as an element edit. Object snapping and complete
  modifier/resize parity remain open.
- Native calls the original `renderInteractiveScene` using a narrowed,
  framework-independent rendering contract. Guarded native gesture handles
  remain until corresponding editing operations are safe; original React
  renderer defaults are unchanged.
- The persistent core scene receives durable documents rather than every
  pointer preview. Pointer-up consumes the final coordinate, cancelled or
  rejected gestures restore the correct baseline, and external document
  replacement releases pointer capture. Isolated core transactions still
  copy scene elements; large-scene performance is not measured.
- Interactive raster cropping uses original crop/uncrop and resize-handle
  hit testing, original crop rendering and modifiers. Crop-window content
  panning is shared with React, including rotation, flip and edge clamping.
  Existing native import/graph eligibility is retained.
- Failed room-leave attempts no longer unmount the active editor and lose
  its undo stack. Room/local boundaries retain independent session lifetimes.
- Added grid and interactive crop regression fixtures; none were executed.
  Full action dispatch, object snapping, all tools, rich text/links/embeds,
  complete UI and localization, unified offline history, production cutover,
  React removal and browser acceptance remain unfinished.

## Acceptance requirements

Full build, typecheck, unit/browser/visual parity, interoperability between
native and React peers, offline reload, cross-tab persistence, security and
data preservation must be verified before switching production or deleting
React. The user explicitly deferred running tests and builds; no claim that
this draft passes any of these checks is made.

- Native WYSIWYG now latches the original core wrap transition for the editing session, including new and endpoint-bound text; shortening text or resizing the viewport does not revert fixed-width mode. Shared layout adapter and regression fixture; stale caption previews are rejected before rendering. Tests/build not run in this session.

- CI acceptance now includes an independent strict native-only build and browser smoke without the React fallback, in addition to compatibility checks. Both smoke runs wait for the local server. Workflow configured, not executed or verified here.
