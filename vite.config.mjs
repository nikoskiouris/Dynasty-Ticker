import { cp, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { publishedPaths, readingList } from "./content/manifest.js";
import { renderSitemap } from "./netlify/functions/sitemap.js";
import { prerenderShell } from "./scripts/prerender-shell.mjs";

const source = resolve("docs");
const output = resolve("dist");

// Market data and linked site resources have durable public URLs used by
// shared trades, the Netlify functions, crawlers and previously saved links.
const publicFiles = [
  "data",
  "brand",
  "fonts",
  "boot-intent.js",
  "_headers",
  "ads.txt",
  "robots.txt",
  "site.webmanifest",
  "og-image.jpg",
  "favicon.ico",
  "favicon.svg",
  "favicon-32.png",
  "apple-touch-icon.png",
];

export default defineConfig({
  root: source,
  publicDir: false,
  define: { __ANALYSIS_LINKS__: JSON.stringify(readingList) },
  plugins: [
    react(),
    prerenderShell(),
    {
      name: "dynasty-static-files",
      apply: "build",
      async writeBundle() {
        // List exact paths. An /analysis/:slug rewrite would swallow unknown
        // slugs before Netlify's 404 rule. Never ship the refresh job's older,
        // player-only sitemap in place of the public manifest.
        const rules = await readFile(resolve(source, "_redirects"), "utf8");
        const editorial = publishedPaths.map(path => `${path}  ${path}.html  200`);
        const board = JSON.parse(await readFile(resolve(source, "data/player_values.json"), "utf8"));
        await Promise.all([
          writeFile(resolve(output, "_redirects"), [rules, ...editorial, ""].join("\n")),
          writeFile(resolve(output, "sitemap.xml"), renderSitemap(board)),
          ...publicFiles.map(file => cp(resolve(source, file), resolve(output, file), { recursive: true })),
        ]);
      },
    },
  ],
  build: {
    target: "es2022",
    outDir: output,
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: Object.fromEntries(
        ["index", "analysis", "methodology", "privacy", "terms", "404"].map((name) => [name, resolve(source, name + ".html")])
      ),
    },
  },
});
