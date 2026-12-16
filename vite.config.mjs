import { cp } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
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
  "_redirects",
  "ads.txt",
  "robots.txt",
  "sitemap.xml",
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
  plugins: [
    react(),
    prerenderShell(),
    {
      name: "dynasty-static-files",
      apply: "build",
      async writeBundle() {
        await Promise.all(
          publicFiles.map((file) => cp(resolve(source, file), resolve(output, file), { recursive: true }))
        );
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
