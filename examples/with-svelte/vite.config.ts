import { defineConfig, normalizePath, type Plugin } from "vite";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { VitePWA } from "vite-plugin-pwa";

const fallbackModule = "virtual:excalidraw-fallback";
const resolvedFallbackModule = "\0" + fallbackModule;
const fallbackFile = normalizePath(fileURLToPath(new URL("./src/ExcalidrawEditor.svelte", import.meta.url)));

/** Native-only mode never resolves or imports the React fallback, not even
 * as a dead dynamic import. The default editor retains lazy compatibility. */
function fallbackEntry(nativeOnly: boolean): Plugin {
  return {
    name: "excalidraw-fallback-entry",
    resolveId(id) { return id === fallbackModule ? resolvedFallbackModule : undefined; },
    load(id) {
      if (id !== resolvedFallbackModule) return;
      return nativeOnly
        ? "export const hasFullEditor = false; export const loadFullEditor = null;"
        : "export const hasFullEditor = true; export const loadFullEditor = () => import(" + JSON.stringify(fallbackFile) + ");";
    },
  };
}

/** Visit native lazy features as well as startup. Only the explicit
 * compatibility editor's dynamic entry is exempt in the default build. */
function nativeEntryBoundary(nativeOnly: boolean): Plugin {
  return {
    name: "native-entry-boundary",
    apply: "build",
    generateBundle(_options, bundle) {
      const visited = new Set<string>();
      const violations = new Set<string>();
      const forbidden = /(?:^|\/)(?:react|react-dom|jotai|jotai-scope)(?:\/|$)/;
      const isFallback = (id: string | null | undefined) => !!id && normalizePath(id).split("?")[0] === fallbackFile;
      const inspect = (name: string, via: string[]) => {
        if (visited.has(name)) return;
        visited.add(name);
        const chunk = bundle[name];
        if (!chunk || chunk.type !== "chunk") {
          if (forbidden.test(name) || name === "@excalidraw/excalidraw") violations.add([...via, name].join(" -> "));
          return;
        }
        for (const id of Object.keys(chunk.modules)) {
          const normalized = normalizePath(id);
          if ((normalized.includes("/node_modules/") && forbidden.test(normalized)) || isFallback(id)) {
            violations.add([...via, name, normalized].join(" -> "));
          }
        }
        for (const dependency of chunk.imports) inspect(dependency, [...via, name]);
        for (const dependency of chunk.dynamicImports) {
          const target = bundle[dependency];
          if (!nativeOnly && target?.type === "chunk" && isFallback(target.facadeModuleId)) continue;
          inspect(dependency, [...via, name]);
        }
      };
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === "chunk" && (chunk.isEntry || nativeOnly)) inspect(chunk.fileName, []);
      }
      if (violations.size) {
        const message = "Native editor imports React/Jotai dependencies: " + [...violations].join(", ");
        if (nativeOnly || process.env.EXCALIDRAW_ASSERT_NATIVE_ENTRY === "1") this.error(message);
        else this.warn(message);
      }
    },
  };
}

// Consume built monorepo packages rather than importing React TSX sources.
// Run "yarn build:packages" from the repository root before starting Vite.
export const createSvelteConfig = (nativeOnly = false) => defineConfig({
  envDir: "../..",
  plugins: [
    fallbackEntry(nativeOnly),
    svelte(),
    nativeEntryBoundary(nativeOnly),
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

export default createSvelteConfig();
