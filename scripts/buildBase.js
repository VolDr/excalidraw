const path = require("path");

const { build } = require("esbuild");
const { assertFrameworkBoundary } = require("./assertFrameworkBoundary");

// contains all dependencies bundled inside
const getConfig = (outdir) => ({
  outdir,
  bundle: true,
  metafile: true,
  format: "esm",
  entryPoints: ["src/index.ts"],
  entryNames: "[name]",
  assetNames: "[dir]/[name]",
  alias: {
    "@excalidraw/utils": path.resolve(__dirname, "../packages/utils/src"),
  },
  external: [
    "@excalidraw/common",
    "@excalidraw/element",
    "@excalidraw/math",
    "@excalidraw/fractional-indexing",
  ],
});

function buildDev(config) {
  return build({
    ...config,
    sourcemap: true,
    define: {
      "import.meta.env": JSON.stringify({ DEV: true }),
    },
  });
}

function buildProd(config) {
  return build({
    ...config,
    minify: true,
    define: {
      "import.meta.env": JSON.stringify({ PROD: true }),
    },
  });
}

const createESMRawBuild = async () => {
  // development unminified build with source maps
  assertFrameworkBoundary(await buildDev(getConfig("dist/dev")), "src/index.ts");

  // production minified build without sourcemaps
  assertFrameworkBoundary(await buildProd(getConfig("dist/prod")), "src/index.ts");
};

(async () => {
  await createESMRawBuild();
})();
