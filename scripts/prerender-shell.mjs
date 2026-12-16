import { basename } from "node:path";
import { injectPlayerMeta as injectPageMeta } from "../netlify/lib/player-share.js";
import { SITE_ORIGIN, markNoindex } from "../netlify/lib/trade-share.js";
import { createServer } from "vite";
import { validatePublication } from "../content/manifest.js";

// Compile the same TSX and scoped CSS for the initial document and hydration.
// Legal pages and the navigation links remain usable before JavaScript starts.
export function prerenderShell() {
  let root;
  let define;
  let renderer;
  return {
    name: "dynasty-prerender-shell",
    configResolved(config) {
      root = config.root;
      define = config.define;
    },
    transformIndexHtml: {
      order: "post",
      async handler(html, context) {
        const slot = "<!--dynasty-shell-->";
        if (!html.includes(slot)) return html;
        const server =
          context.server ||
          (await (renderer ??= createServer({
            root,
            define,
            configFile: false,
            appType: "custom",
            server: { middlewareMode: true, ws: false, hmr: false, watch: null },
            optimizeDeps: { noDiscovery: true },
            esbuild: { jsx: "automatic" },
          })));
        const { prerender } = await server.ssrLoadModule("/react/shell/prerender.tsx");
        return html.replace(slot, () => prerender(basename(context.filename)));
      },
    },
    // Run after Vite has finalized the asset URLs. Keep a neutral template
    // for player/league/share requests so no home content leaks into them.
    generateBundle: {
      order: "post",
      async handler(_, bundle) {
        const index = bundle["index.html"];
        if (!index || !renderer) throw new Error("Missing app shell");
        const shell = index.source;
        const slot = '<div id="public-preview"></div>';
        if (!shell.includes(slot)) throw new Error("Missing public page slot");
        const { publicPages, editorialPages } = await (await renderer).ssrLoadModule("/react/shell/publicPages.tsx");
        // Use an independent, static document. No desk boot, market fetch,
        // league controls or client-side rendering is needed to read an article.
        validatePublication();
        const publication = bundle["analysis.html"];
        const template = publication?.source;
        const content = '<div id="publication"></div>';
        if (!template?.includes(content)) throw new Error("Missing editorial template");
        for (const page of editorialPages(SITE_ORIGIN)) {
          const json = JSON.stringify(page.schema).replaceAll("<", "\\u003c");
          const source = injectPageMeta(template, page)
            .replace('property="og:type" content="website"', page.schema["@type"] === "Article"
              ? 'property="og:type" content="article"' : 'property="og:type" content="website"')
            .replace("</head>", () => `  <script type="application/ld+json">${json}</script>\n  </head>`)
            .replace(content, () => page.html);
          if (page.path === "/analysis") publication.source = source;
          else this.emitFile({ type: "asset", fileName: page.path.slice(1) + ".html", source });
        }
        this.emitFile({ type: "asset", fileName: "shell.html", source: shell });
        const leagues = injectPageMeta(shell, {
          path: "/leagues",
          title: "My Leagues | Dynasty Ticker",
          description: "Open your Sleeper or ESPN fantasy league to explore rosters and weekly matchups.",
        });
        this.emitFile({ type: "asset", fileName: "leagues.html", source: markNoindex(leagues) });
        for (const page of publicPages()) {
          const source = injectPageMeta(shell, page).replace(slot, () => `<div id="public-preview">${page.html}</div>`);
          // Home opens /players via replaceState. Use that same canonical
          // and article on both URLs, including before JavaScript runs.
          if (page.path === "/players") index.source = source;
          this.emitFile({ type: "asset", fileName: page.path.slice(1) + ".html", source });
        }
      },
    },
    async closeBundle() {
      if (renderer) await (await renderer).close();
    },
  };
}
