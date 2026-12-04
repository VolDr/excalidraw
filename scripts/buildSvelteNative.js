const { spawnSync } = require("node:child_process");
const path = require("node:path");

const cwd = path.resolve(__dirname, "..");
const env = { ...process.env, EXCALIDRAW_ASSERT_NATIVE_ENTRY: "1" };
const windows = process.platform === "win32";
for (const args of [["build:packages"], ["--cwd", "./examples/with-svelte", "build:native"]]) {
  const result = spawnSync(windows ? "yarn.cmd" : "yarn", args, {
    cwd, env, stdio: "inherit", shell: windows,
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
