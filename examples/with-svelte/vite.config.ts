import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { VitePWA } from "vite-plugin-pwa";

// Inspect the eager native entry graph separately from the intentionally lazy
// React compatibility editor. This is a build-time acceptance guard, not a
// substitute for exercising the editor and its deferred features.
function nativeEntryBoundary(): Plugin {
  return {
    name: "native-entry-boundary",
    apply: "build",
    generateBundle(_options, bundle) {
      const visited = new Set<string>();
      const violations = new Set<string>();
      const forbidden = /(?:^|\/)(?:react|react-dom|jotai|jotai-scope)(?:\/|$)/;
      const inspect = (name: string) => {
        if (visited.has(name)) return;
        visited.add(name);
        const chunk = bundle[name];
        if (!chunk || chunk.type !== "chunk") {
          if (forbidden.test(name)) violations.add(name);
          return;
        }
        for (const id of Object.keys(chunk.modules)) {
          const normalized = id.replace(/\\/g, "/");
          if (normalized.includes("/node_modules/") && forbidden.test(normalized)) {
            violations.add(normalized);
          }
        }
        for (const dependency of chunk.imports) inspect(dependency);
      };
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === "chunk" && chunk.isEntry) inspect(chunk.fileName);
      }
      if (violations.size) {
        const message = "Native entry eagerly imports React/Jotai dependencies: " +
          [...violations].join(", ");
        if (process.env.EXCALIDRAW_ASSERT_NATIVE_ENTRY === "1") this.error(message);
        else this.warn(message);
      }
    },
  };
}

// Consume built monorepo packages rather than importing React TSX sources.
// Run "yarn build:packages" from the repository root before starting Vite.
export default defineConfig({
  envDir: "../..",
  plugins: [
    svelte(),
    nativeEntryBoundary(),
    VitePWA({
      registerType: "prompt",
      injectRegister: "auto",
      manifest: {
        id: "excalidraw-svelte",
        name: "Excalidraw Svelte",
        short_name: "Excalidraw",
        display: "standalone",
        start_url: "./",
        scope: "./",
        theme_color: "#121212",
        background_color: "#ffffff",
      },
      workbox: {
        // Only application assets are cached, never room requests or user files.
        globPatterns: ["**/*.{html,js,css,woff2,svg,png}"],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: "index.html",
      },
    }),
  ],
});
