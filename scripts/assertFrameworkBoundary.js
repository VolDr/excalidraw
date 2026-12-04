const path = require("node:path");

const normalized = (value) => value.replace(/\\/g, "/");
const forbidden = (value) => {
  const name = normalized(value);
  return /(?:^|\/)(?:react|react-dom|jotai|jotai-scope)(?:\/|$)/.test(name) ||
    name === "@excalidraw/excalidraw";
};

/** esbuild outputs can vendor dependencies into dist/index.js. Inspect the
 * actual input provenance and all reachable static/dynamic output imports,
 * rather than relying on filenames seen by a downstream Vite bundler. */
function inspectFrameworkBoundary(metafile, entryPoint) {
  const outputs = new Map(Object.entries(metafile.outputs).map(([name, output]) => [normalized(name), output]));
  const roots = [...outputs].filter(([, output]) => output.entryPoint &&
    normalized(output.entryPoint) === normalized(entryPoint)).map(([name]) => name);
  if (!roots.length) throw new Error("Missing audited entry point: " + entryPoint);
  const violations = new Set();
  const visited = new Set();
  const inspect = (name) => {
    if (visited.has(name)) return;
    visited.add(name);
    const output = outputs.get(name);
    if (!output) return;
    for (const [input, info] of Object.entries(output.inputs || {})) {
      if (info.bytesInOutput > 0 && forbidden(input)) violations.add(normalized(input));
    }
    for (const dependency of output.imports || []) {
      const target = normalized(dependency.path);
      if (forbidden(target)) violations.add(target);
      if (!dependency.external) {
        const resolved = outputs.has(target) ? target : path.posix.normalize(path.posix.join(path.posix.dirname(name), target));
        if (outputs.has(resolved)) inspect(resolved);
      }
    }
  };
  roots.forEach(inspect);
  return [...violations].sort();
}

function assertFrameworkBoundary(result, entryPoint) {
  const violations = inspectFrameworkBoundary(result.metafile, entryPoint);
  if (!violations.length) return;
  const message = "Framework-free package boundary (" + entryPoint + "): " + violations.join(", ");
  if (process.env.EXCALIDRAW_ASSERT_NATIVE_ENTRY === "1") throw new Error(message);
  console.warn(message);
}
module.exports = { inspectFrameworkBoundary, assertFrameworkBoundary };
