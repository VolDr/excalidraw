import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { VitePWA } from "vite-plugin-pwa";

// Consume built monorepo packages rather than importing React TSX sources.
// Run "yarn build:packages" from the repository root before starting Vite.
export default defineConfig({
  envDir: "../..",
  plugins: [
    svelte(),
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
