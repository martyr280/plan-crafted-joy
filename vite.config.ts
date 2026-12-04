// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";

// DEV ONLY: serves the gitignored local territory fixture so the page can be previewed without a database.
// Active only on the dev server and only when VITE_TERRITORY_FIXTURE=1; never part of a build.
const FIXTURE_FILES = new Set(["territories.geojson", "reference_pins.json", "sales_rows.json"]);
function devFixturePlugin(): Plugin {
  return {
    name: "dev-territory-fixture",
    apply: "serve",
    configureServer(server) {
      if (process.env.VITE_TERRITORY_FIXTURE !== "1") return;
      server.middlewares.use("/__dev-fixture", (req, res, next) => {
        const name = (req.url ?? "").replace(/^\//, "").split("?")[0];
        if (!FIXTURE_FILES.has(name)) return next();
        try {
          const body = readFileSync(resolve(process.cwd(), "territory-fixture.local", name));
          res.setHeader("content-type", "application/json");
          res.setHeader("cache-control", "no-store");
          res.end(body);
        } catch {
          res.statusCode = 404;
          res.end("missing");
        }
      });
    },
  };
}

export default defineConfig({
  vite: {
    plugins: [mcpPlugin(), devFixturePlugin()],
  },
});
