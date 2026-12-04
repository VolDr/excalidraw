const test = require("node:test");
const assert = require("node:assert/strict");
const { inspectFrameworkBoundary } = require("./assertFrameworkBoundary");

test("detects bundled React inputs and lazy external dependencies", () => {
  const metafile = { outputs: {
    "dist/headless.js": { entryPoint: "headless.ts", inputs: { "src/headless.ts": { bytesInOutput: 10 } }, imports: [
      { path: "./lazy.js", kind: "dynamic-import" },
      { path: "dist/shared.js", kind: "import-statement" },
    ] },
    "dist/lazy.js": { inputs: {}, imports: [{ path: "jotai/vanilla", external: true }] },
    "dist/shared.js": { inputs: { "node_modules\\react\\index.js": { bytesInOutput: 20 }, "node_modules/react-dom/client.js": { bytesInOutput: 0 } }, imports: [] },
    "dist/index.js": { entryPoint: "index.tsx", inputs: { "node_modules/react-dom/client.js": { bytesInOutput: 100 } }, imports: [] },
  } };
  assert.deepEqual(inspectFrameworkBoundary(metafile, "headless.ts"), ["jotai/vanilla", "node_modules/react/index.js"]);
});
test("rejects a headless self-import of the React entry", () => {
  const metafile = { outputs: { "dist/index.js": { entryPoint: "src/index.ts", inputs: {}, imports: [{ path: "@excalidraw/excalidraw", external: true }] } } };
  assert.deepEqual(inspectFrameworkBoundary(metafile, "src/index.ts"), ["@excalidraw/excalidraw"]);
});
test("requires the audited entry and allows a pure package graph", () => {
  const metafile = { outputs: { "dist/index.js": { entryPoint: "src/index.ts", inputs: { "src/index.ts": { bytesInOutput: 10 } }, imports: [{ path: "@excalidraw/math", external: true }] } } };
  assert.deepEqual(inspectFrameworkBoundary(metafile, "src/index.ts"), []);
  assert.throws(() => inspectFrameworkBoundary(metafile, "headless.ts"), /Missing audited entry point/);
});
