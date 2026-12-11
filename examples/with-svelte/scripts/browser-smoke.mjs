import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// The browser dependency is installed into an isolated CI temp directory,
// rather than changing the application's lockfile or production dependencies.
const { chromium } = await import(process.env.PLAYWRIGHT_ENTRY ?? "playwright");

const url = process.env.SVELTE_SMOKE_URL ?? "http://127.0.0.1:3008";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  acceptDownloads: true,
});
// Exercise the real legacy branch of browser-fs-access, whose picker is
// interceptable by Playwright and whose saves emit a download event.
// The native File System Access API needs a separate browser acceptance pass.
await context.addInitScript(() => {
  Reflect.deleteProperty(window, "showOpenFilePicker");
  Reflect.deleteProperty(window, "showSaveFilePicker");
});
const page = await context.newPage();
const errors = [];

page.on("pageerror", (error) => errors.push(error.message));

const saveScene = async () => {
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Сохранить как", exact: true }).click();
  const download = await downloadEvent;
  const savedPath = await download.path();
  assert.ok(savedPath, "Browser should produce a downloadable document");
  return JSON.parse(await readFile(savedPath, "utf8"));
};

const importScene = async (scene, name) => {
  const chooserEvent = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Открыть", exact: true }).click();
  const chooser = await chooserEvent;
  await chooser.setFiles({
    name,
    mimeType: "application/vnd.excalidraw+json",
    buffer: Buffer.from(JSON.stringify(scene)),
  });
  await page.getByText("Открыт файл: " + name, { exact: true }).waitFor();
};

// Undo/redo intentionally generates new element revisions and may keep deleted
// tombstones. Compare live document content and ordering, not version stamps.
const semanticScene = (scene) => ({
  ...scene,
  elements: scene.elements.filter(el => !el.isDeleted).map(({ version, versionNonce, updated, index, ...element }) => element),
});
const assertRestored = (actual, expected) => assert.deepEqual(semanticScene(actual), semanticScene(expected));

try {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.locator(".toolbar select").selectOption("ru-RU");
  await page.getByText("Нативный Canvas", { exact: true }).waitFor();
  if (process.env.SVELTE_SMOKE_NATIVE_ONLY === "1") {
    assert.equal(await page.locator(".mode-buttons").count(), 0, "Native-only build must not expose the React fallback");
  }
  await page.locator(".native-viewport canvas").waitFor();
  await page.waitForFunction(() => {
    const canvas = document.querySelector(".native-viewport canvas");
    return canvas && canvas.width > 300 && canvas.height > 200;
  });
  assert.ok(
    await page.getByText("Нативный Canvas", { exact: true }).isVisible(),
    "Svelte native editor should be the default view",
  );

  const area = await page.locator(".native-viewport").boundingBox();
  assert.ok(area && area.width > 400 && area.height > 300);
  const x = area.x + 115;
  const y = area.y + 115;

  await page.getByRole("button", { name: "Прямоугольник" }).click();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 145, y + 95, { steps: 6 });
  await page.mouse.up();

  let scene = await saveScene();
  assert.equal(scene.elements.filter((e) => !e.isDeleted && e.type === "rectangle").length, 1);
  assert.equal(scene.elements[0].width, 145);
  assert.equal(scene.elements[0].height, 95);

  await page.getByRole("button", { name: "Выделение области", exact: true }).click();
  await page.mouse.click(x + 50, y + 50);
  await page.locator(".native-viewport").press("Control+d");
  scene = await saveScene();
  assert.equal(scene.elements.filter((e) => !e.isDeleted && e.type === "rectangle").length, 2);

  await page.locator(".native-viewport").press("Control+z");
  scene = await saveScene();
  assert.equal(scene.elements.filter((e) => !e.isDeleted && e.type === "rectangle").length, 1);

  await page.getByRole("button", { name: "Текст", exact: true }).click();
  await page.mouse.click(x + 275, y + 175);
  const input = page.locator(".native-viewport textarea.text-input");
  await input.waitFor();
  await input.fill("Hello\nWorld");
  await input.press("Control+Enter");
  await input.waitFor({ state: "hidden" });

  scene = await saveScene();
  const texts = scene.elements.filter((e) => !e.isDeleted && e.type === "text");
  assert.equal(texts.length, 1);
  assert.equal(texts[0].text, "Hello\nWorld");
  assert.ok(texts[0].height > texts[0].fontSize);
  assert.ok(texts[0].width > 0);
  const originalText = texts[0];

  // Edit the existing text rather than creating another text element.
  await page.mouse.dblclick(x + 289, y + 184);
  await input.waitFor();
  assert.equal(await input.inputValue(), "Hello\nWorld");
  await input.fill("Edited text\nSecond line");
  await input.press("Control+Enter");
  await input.waitFor({ state: "hidden" });

  scene = await saveScene();
  const edited = scene.elements.find((e) => e.id === originalText.id);
  assert.ok(edited);
  assert.equal(edited.text, "Edited text\nSecond line");
  assert.equal(edited.originalText, "Edited text\nSecond line");
  assert.equal(edited.version, originalText.version + 1);
  assert.equal(scene.elements.filter((e) => !e.isDeleted && e.type === "text").length, 1);

  // Reopening and committing unchanged text must not produce a new revision.
  await page.mouse.dblclick(x + 289, y + 184);
  await input.waitFor();
  await input.press("Control+Enter");
  await input.waitFor({ state: "hidden" });
  scene = await saveScene();
  assert.equal(scene.elements.find((e) => e.id === edited.id).version, edited.version);

  // Text edits form one undo/redo transaction.
  await page.locator(".native-viewport").press("Control+z");
  scene = await saveScene();
  assert.equal(scene.elements.find((e) => e.id === edited.id).text, "Hello\nWorld");
  await page.locator(".native-viewport").press("Control+y");
  scene = await saveScene();
  assert.equal(scene.elements.find((e) => e.id === edited.id).text, edited.text);

  // Roundtrip via the real file-import UI, preserving metadata and identities.
  const exported = structuredClone(scene);
  await importScene(exported, "roundtrip.excalidraw");
  const imported = await saveScene();
  assert.deepEqual(imported, exported);
  assert.deepEqual(errors, []);

  // Attach a label to the existing independent rectangle in native mode.
  const rect = imported.elements.find(
    (element) => element.type === "rectangle" && !element.isDeleted,
  );
  assert.ok(rect, "Imported scene must include a rectangle");
  const cx = area.x + rect.x + rect.width / 2;
  const cy = area.y + rect.y + rect.height / 2;
  await page.mouse.dblclick(cx, cy);
  await input.waitFor();
  await input.fill("Bound text\nInside rectangle");
  await input.press("Control+Enter");
  await input.waitFor({ state: "hidden" });
  let withLabel = await saveScene();
  const labeledBox = withLabel.elements.find((element) => element.id === rect.id);
  assert.equal(labeledBox.boundElements.length, 1);
  const boundId = labeledBox.boundElements[0].id;
  assert.equal(labeledBox.boundElements[0].type, "text");
  const firstLabel = withLabel.elements.find((element) => element.id === boundId);
  assert.equal(firstLabel.containerId, rect.id);
  assert.equal(firstLabel.originalText, "Bound text\nInside rectangle");

  // Update the reciprocal bound label and restore it using undo.
  await page.mouse.dblclick(cx, cy);
  await input.waitFor();
  assert.equal(await input.inputValue(), firstLabel.originalText);
  await input.fill("Edited bound text");
  await input.press("Control+Enter");
  await input.waitFor({ state: "hidden" });
  withLabel = await saveScene();
  assert.equal(
    withLabel.elements.find((element) => element.id === boundId).originalText,
    "Edited bound text",
  );
  assert.equal(withLabel.elements.find((element) => element.id === boundId).version,
    firstLabel.version + 1);
  await page.locator(".native-viewport").press("Control+z");
  withLabel = await saveScene();
  assert.equal(
    withLabel.elements.find((element) => element.id === boundId).originalText,
    firstLabel.originalText,
  );

  // Duplicating a labeled shape must clone and relink its label, not point
  // the new container back to the original text.
  await page.mouse.click(cx, cy);
  await page.locator(".native-viewport").press("Control+d");
  const withCopy = await saveScene();
  const copiedBox = withCopy.elements.find(
    (element) =>
      element.type === "rectangle" &&
      element.id !== rect.id &&
      !element.isDeleted,
  );
  assert.ok(copiedBox, "Duplicated box must be saved");
  assert.equal(copiedBox.boundElements?.length, 1);
  const copiedLabel = withCopy.elements.find(
    (element) => element.id === copiedBox.boundElements[0].id,
  );
  assert.ok(copiedLabel, "Duplicated label must be saved");
  assert.notEqual(copiedLabel.id, boundId);
  assert.equal(copiedLabel.containerId, copiedBox.id);
  assert.equal(copiedLabel.originalText, firstLabel.originalText);
  assert.equal(
    withCopy.elements.find((element) => element.id === rect.id)
      .boundElements[0].id,
    boundId,
  );
  await page.locator(".native-viewport").press("Control+z");
  const restored = await saveScene();
  assertRestored(restored, withLabel);

  // A native flat group must include the bound label as an internal member.
  await page.getByRole("button", { name: "Эллипс" }).click();
  await page.mouse.move(x + 370, y + 10);
  await page.mouse.down();
  await page.mouse.move(x + 455, y + 95, { steps: 5 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Выделение области", exact: true }).click();
  await page.locator(".native-viewport").press("Control+a");
  await page.locator(".native-viewport").press("Control+g");
  const groupedScene = await saveScene();
  const originalGroupedBox = groupedScene.elements.find((e) => e.id === rect.id);
  const originalGroupedLabel = groupedScene.elements.find((e) => e.id === boundId);
  assert.ok(originalGroupedBox.groupIds.length === 1);
  const groupId = originalGroupedBox.groupIds[0];
  assert.deepEqual(originalGroupedLabel.groupIds, [groupId]);
  assert.ok(
    groupedScene.elements.filter((e) => !e.isDeleted && e.groupIds.includes(groupId)).length >= 3,
  );

  // Import/export a grouped scene without losing reciprocal links or group IDs.
  await importScene(groupedScene, "grouped.excalidraw");
  assert.deepEqual(await saveScene(), groupedScene);

  await page.mouse.click(cx, cy);
  await page.locator(".native-viewport").press("Control+d");
  const duplicatedGroup = await saveScene();
  const groupCopy = duplicatedGroup.elements.find(
    (e) => e.type === "rectangle" && e.id !== rect.id && !e.isDeleted,
  );
  assert.ok(groupCopy, "Whole-group duplication must copy the bound box");
  assert.notEqual(groupCopy.groupIds[0], groupId);
  const copiedGroupLabel = duplicatedGroup.elements.find(
    (e) => e.id === groupCopy.boundElements?.[0]?.id,
  );
  assert.ok(copiedGroupLabel);
  assert.equal(copiedGroupLabel.containerId, groupCopy.id);
  assert.deepEqual(copiedGroupLabel.groupIds, groupCopy.groupIds);
  assert.equal(
    duplicatedGroup.elements.find((e) => e.id === rect.id).boundElements[0].id,
    boundId,
  );
  await page.locator(".native-viewport").press("Control+z");
  assertRestored(await saveScene(), groupedScene);

  // After undo resets the selection, select the group and ungroup it.
  await page.mouse.click(cx, cy);
  await page.locator(".native-viewport").press("Control+Shift+g");
  const ungroupedScene = await saveScene();
  assert.ok(ungroupedScene.elements.every((e) => e.groupIds.length === 0));
  assert.equal(
    ungroupedScene.elements.find((e) => e.id === boundId).containerId,
    rect.id,
  );
  assert.equal(
    ungroupedScene.elements.find((e) => e.id === rect.id).boundElements[0].id,
    boundId,
  );
  // Resize and rotate a supported two-root group through visible handles.
  const ungroupedEllipse = ungroupedScene.elements.find(
    (e) => e.type === "ellipse" && !e.isDeleted,
  );
  assert.ok(ungroupedEllipse);
  await page.mouse.click(cx, cy);
  await page.mouse.click(
    area.x + ungroupedEllipse.x + ungroupedEllipse.width / 2,
    area.y + ungroupedEllipse.y + ungroupedEllipse.height / 2,
    { modifiers: ["Shift"] },
  );
  await page.locator(".native-viewport").press("Control+g");
  const transformStart = await saveScene();
  const sourceBox = transformStart.elements.find((e) => e.id === rect.id);
  const sourceEllipse = transformStart.elements.find((e) => e.id === ungroupedEllipse.id);
  assert.deepEqual(sourceBox.groupIds, sourceEllipse.groupIds);
  const left = Math.min(sourceBox.x, sourceEllipse.x);
  const top = Math.min(sourceBox.y, sourceEllipse.y);
  const right = Math.max(
    sourceBox.x + sourceBox.width,
    sourceEllipse.x + sourceEllipse.width,
  );
  const bottom = Math.max(
    sourceBox.y + sourceBox.height,
    sourceEllipse.y + sourceEllipse.height,
  );

  await page.mouse.move(area.x + right, area.y + bottom);
  await page.mouse.down();
  await page.mouse.move(area.x + right + 60, area.y + bottom + 35, {
    steps: 8,
  });
  await page.mouse.up();
  const scaledGroup = await saveScene();
  const scaledBox = scaledGroup.elements.find((e) => e.id === rect.id);
  const scaledEllipse = scaledGroup.elements.find((e) => e.id === ungroupedEllipse.id);
  const scaledLabel = scaledGroup.elements.find((e) => e.id === boundId);
  assert.ok(scaledBox.width > sourceBox.width);
  assert.ok(scaledEllipse.width > sourceEllipse.width);
  assert.equal(scaledLabel.containerId, rect.id);
  assert.deepEqual(scaledLabel.groupIds, scaledBox.groupIds);
  await page.locator(".native-viewport").press("Control+z");
  assertRestored(await saveScene(), transformStart);

  // Undo clears selection; reselect the group before dragging its rotation handle.
  await page.mouse.click(cx, cy);
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;
  await page.mouse.move(area.x + midX, area.y + top - 28);
  await page.mouse.down();
  await page.mouse.move(area.x + midX + 170, area.y + midY, { steps: 8 });
  await page.mouse.up();
  const rotatedGroup = await saveScene();
  const rotatedBox = rotatedGroup.elements.find((e) => e.id === rect.id);
  const rotatedLabel = rotatedGroup.elements.find((e) => e.id === boundId);
  assert.ok(Math.abs(rotatedBox.angle) > 0.1);
  assert.ok(Math.abs(rotatedBox.angle - rotatedLabel.angle) < 0.0001);
  assert.equal(rotatedLabel.containerId, rect.id);
  await page.locator(".native-viewport").press("Control+z");
  assertRestored(await saveScene(), transformStart);
  assert.deepEqual(errors, []);

  // A self-contained .excalidraw import exercises a simple, unbound arrow
  // independently of the more complex labeled group above.
  const linearBox = {
    ...structuredClone(sourceBox),
    id: "smoke-simple-box",
    x: 90,
    y: 120,
    width: 100,
    height: 80,
    angle: 0,
    groupIds: [],
    boundElements: null,
  };
  const linearArrow = {
    ...structuredClone(linearBox),
    id: "smoke-simple-arrow",
    type: "arrow",
    x: 260,
    y: 130,
    width: 110,
    height: 80,
    points: [[0, 0], [110, 80]],
    startBinding: null,
    endBinding: null,
    elbowed: false,
    startArrowhead: null,
    endArrowhead: "arrow",
  };
  const linearScene = {
    ...transformStart,
    elements: [linearBox, linearArrow],
  };
  await importScene(linearScene, "simple-linear-group.excalidraw");
  await page.locator(".native-viewport").press("Control+a");
  await page.locator(".native-viewport").press("Control+g");
  const linearGrouped = await saveScene();
  assert.deepEqual(
    linearGrouped.elements[0].groupIds,
    linearGrouped.elements[1].groupIds,
  );
  assert.equal(linearGrouped.elements[0].groupIds.length, 1);
  await page.mouse.move(area.x + 370, area.y + 210);
  await page.mouse.down();
  await page.mouse.move(area.x + 445, area.y + 260, { steps: 8 });
  await page.mouse.up();
  const linearScaled = await saveScene();
  const scaledArrow = linearScaled.elements[1];
  assert.ok(scaledArrow.width > linearArrow.width);
  assert.ok(scaledArrow.points[1][0] > linearArrow.points[1][0]);
  assert.ok(scaledArrow.points[1][1] > linearArrow.points[1][1]);
  assert.equal(scaledArrow.startBinding, null);
  assert.equal(scaledArrow.endBinding, null);
  await page.locator(".native-viewport").press("Control+z");
  assertRestored(await saveScene(), linearGrouped);

  await page.mouse.click(area.x + 140, area.y + 160);
  await page.mouse.move(area.x + 230, area.y + 92);
  await page.mouse.down();
  await page.mouse.move(area.x + 370, area.y + 165, { steps: 8 });
  await page.mouse.up();
  const linearRotated = await saveScene();
  assert.ok(Math.abs(linearRotated.elements[1].angle) > 0.1);
  assert.deepEqual(linearRotated.elements[1].points, linearArrow.points);
  assert.deepEqual(linearRotated.elements[0].groupIds, linearRotated.elements[1].groupIds);
  assert.deepEqual(errors, []);

  // Native copy/paste uses tagged clipboard content. Drive the actual DOM
  // ClipboardEvent handlers without relying on OS clipboard permissions in CI.
  await page.locator(".native-viewport").press("Control+a");
  const beforePaste = await saveScene();
  const clipboardJSON = await page.locator(".native-viewport").evaluate((viewport) => {
    const data = new DataTransfer();
    const event = new ClipboardEvent("copy", {
      bubbles: true, cancelable: true, clipboardData: data,
    });
    viewport.dispatchEvent(event);
    return data.getData("text/plain");
  });
  assert.equal(JSON.parse(clipboardJSON).type, "excalidraw/clipboard");
  await page.locator(".native-viewport").evaluate((viewport, text) => {
    const data = new DataTransfer();
    data.setData("text/plain", text);
    viewport.dispatchEvent(new ClipboardEvent("paste", {
      bubbles: true, cancelable: true, clipboardData: data,
    }));
  }, clipboardJSON);
  const afterPaste = await saveScene();
  const beforeIds = new Set(beforePaste.elements.map(e => e.id));
  const liveBefore = beforePaste.elements.filter(e => !e.isDeleted);
  const added = afterPaste.elements.filter(e => !beforeIds.has(e.id) && !e.isDeleted);
  assert.equal(added.length, liveBefore.length);
  assert.equal(new Set(afterPaste.elements.map(e => e.id)).size, afterPaste.elements.length);
  assert.equal(added[0].groupIds.length, 1);
  assert.notEqual(added[0].groupIds[0], liveBefore[0].groupIds[0]);
  assert.deepEqual(afterPaste.elements.filter(e => beforeIds.has(e.id)).map(e => e.id), beforePaste.elements.map(e => e.id));

  // The original paste path centers at the same cursor on repeated paste.
  await page.locator(".native-viewport").evaluate((viewport, text) => {
    const data = new DataTransfer();
    data.setData("text/plain", text);
    viewport.dispatchEvent(new ClipboardEvent("paste", {
      bubbles: true, cancelable: true, clipboardData: data,
    }));
  }, clipboardJSON);
  const twicePasted = await saveScene();
  const firstPasteIds = new Set(afterPaste.elements.map(e => e.id));
  const addedAgain = twicePasted.elements.filter(e => !firstPasteIds.has(e.id) && !e.isDeleted);
  assert.equal(addedAgain.length, liveBefore.length);
  for (const element of addedAgain) {
    const first = added.find(e => e.type === element.type);
    assert.ok(first);
    assert.ok(Math.abs(element.x - first.x) < 0.0001);
    assert.ok(Math.abs(element.y - first.y) < 0.0001);
  }
  await page.locator(".native-viewport").press("Control+z");
  assertRestored(await saveScene(), afterPaste);
  await page.locator(".native-viewport").press("Control+z");
  assertRestored(await saveScene(), beforePaste);

  // Cutting the same full native group must be one undoable transaction.
  await page.locator(".native-viewport").press("Control+a");
  const cutJSON = await page.locator(".native-viewport").evaluate((viewport) => {
    const data = new DataTransfer();
    viewport.dispatchEvent(new ClipboardEvent("cut", {
      bubbles: true, cancelable: true, clipboardData: data,
    }));
    return data.getData("text/plain");
  });
  assert.equal(JSON.parse(cutJSON).type, "excalidraw/clipboard");
  const cutScene = await saveScene();
  assert.equal(
    cutScene.elements.filter(element => liveBefore.some(before => before.id === element.id) && element.isDeleted).length,
    liveBefore.length,
  );
  await page.locator(".native-viewport").press("Control+z");
  assertRestored(await saveScene(), beforePaste);

  // Drop a whole scene through the native host, rather than a picker.
  await page.locator(".native-viewport").evaluate((viewport, drawing) => {
    const data = new DataTransfer();
    data.items.add(new File([JSON.stringify(drawing)], "drop.excalidraw", {
      type: "application/vnd.excalidraw+json",
    }));
    const rect = viewport.getBoundingClientRect();
    viewport.dispatchEvent(new DragEvent("drop", {
      bubbles: true, cancelable: true, dataTransfer: data,
      clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
    }));
  }, beforePaste);
  await page.getByText("drop.excalidraw", { exact: false }).first().waitFor();
  assertRestored(await saveScene(), beforePaste);

  // New parity slice: imported rotated text must be editable by keyboard,
  // keep its angle and identity, and make one undoable content edit.
  const rotatedText = { ...structuredClone(edited), x: 120, y: 120, angle: Math.PI / 4, groupIds: [], frameId: null, isDeleted: false, boundElements: null };
  await importScene({ ...linearScene, elements: [rotatedText] }, "rotated-text.excalidraw");
  await page.getByRole("button", { name: "Выделение области", exact: true }).click();
  const textArea = await page.locator(".native-viewport").boundingBox();
  assert.ok(textArea);
  await page.mouse.click(textArea.x + rotatedText.x + rotatedText.width / 2, textArea.y + rotatedText.y + rotatedText.height / 2);
  await page.locator(".native-viewport").press("Enter");
  await input.waitFor();
  assert.equal(await input.inputValue(), rotatedText.originalText);
  await input.fill("Rotated edit");
  await input.press("Control+Enter");
  await input.waitFor({ state: "hidden" });
  const rotatedEdit = (await saveScene()).elements.find(e => e.id === rotatedText.id);
  assert.equal(rotatedEdit.originalText, "Rotated edit");
  assert.equal(rotatedEdit.angle, rotatedText.angle);
  assert.equal(rotatedEdit.version, rotatedText.version + 1);
  await page.locator(".native-viewport").press("Control+z");
  const undoneText = (await saveScene()).elements.find(e => e.id === rotatedText.id);
  assert.equal(undoneText.originalText, rotatedText.originalText);
  assert.equal(undoneText.angle, rotatedText.angle);

  // The iframe is opt-in. Stub the provider: the test verifies the native
  // activation/DOM lifecycle, not third-party availability.
  await context.route(/^https:\/\/(?:[^/]+\.)?youtube(?:-nocookie)?\.com\//, route =>
    route.fulfill({ contentType: "text/html", body: "<html><body>Embed smoke</body></html>" }));
  const frame = { ...structuredClone(linearBox), id: "smoke-embed-frame", type: "frame", name: "Smoke frame", x: 80, y: 80, width: 320, height: 240, angle: 0, groupIds: [], frameId: null, boundElements: null, isDeleted: false };
  const embed = { ...structuredClone(linearBox), id: "smoke-framed-embed", type: "embeddable", x: 120, y: 120, width: 180, height: 100, angle: 0, groupIds: [], frameId: frame.id, boundElements: null, link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", isDeleted: false };
  await importScene({ ...linearScene, elements: [embed, frame] }, "framed-embed.excalidraw");
  const embedArea = await page.locator(".native-viewport").boundingBox();
  assert.ok(embedArea);
  const iframe = page.locator(".native-embed iframe");
  assert.equal(await iframe.count(), 0, "Import must not activate remote content");
  await page.mouse.dblclick(embedArea.x + embed.x + embed.width / 2, embedArea.y + embed.y + embed.height / 2);
  await iframe.waitFor();
  await iframe.evaluate(node => { window.__smokeEmbed = node; });
  await page.mouse.move(embedArea.x + 30, embedArea.y + 30);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(embedArea.x + 65, embedArea.y + 50, { steps: 4 });
  await page.mouse.up({ button: "middle" });
  assert.equal(await iframe.evaluate(node => window.__smokeEmbed === node), true, "Canvas pan must not recreate the activated iframe");
  await page.locator(".embed-close").press("Space");
  await iframe.waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Тёмная тема" }).click();
  assert.ok(await page.getByRole("button", { name: "Светлая тема" }).isVisible());
  assert.deepEqual(errors, [], "No uncaught browser errors are expected");
  console.log("Browser smoke passed: native canvas, bound groups, resize, rotation, undo, text and JSON export");
} catch (error) {
  await page.screenshot({ path: "/tmp/svelte-smoke-failure.png" }).catch(() => {});
  console.error("Browser smoke failed:", error);
  console.error("DOM state:", await page.evaluate(() => ({
    active: document.activeElement?.tagName,
    textInputs: document.querySelectorAll(".text-input").length,
    toolButtons: [...document.querySelectorAll(".native-toolbar button.active")]
      .map((button) => button.textContent?.trim()),
  })).catch(() => ({})));
  if (errors.length) {
    console.error("Browser page errors:", errors);
  }
  process.exitCode = 1;
} finally {
  await browser.close();
}
