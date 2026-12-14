import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { isCurrentValueBoard } from "../docs/modules/values.js";
import { injectPlayerMeta as injectPageMeta } from "../netlify/lib/player-share.js";
import { markNoindex } from "../netlify/lib/trade-share.js";
import { createServer } from "vite";

// Compile the same TSX and scoped CSS for the initial document and hydration.
// Legal pages and the navigation links remain usable before JavaScript starts.
export function prerenderShell() {
  let root;
  let renderer;
  return {
    name: "dynasty-prerender-shell",
    configResolved(config) {
      root = config.root;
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
        const { publicPages, twoWeeksBefore } = await (await renderer).ssrLoadModule("/react/shell/publicPages.tsx");
        this.emitFile({ type: "asset", fileName: "shell.html", source: shell });
        const leagues = injectPageMeta(shell, {
          path: "/leagues",
          title: "My Leagues · Dynasty Ticker",
          description: "Open your Sleeper or ESPN fantasy league to explore rosters and weekly matchups.",
        });
        const cover = Object.keys(bundle).find((file) => file.startsWith("assets/almanac-cover-") && file.endsWith(".webp"));
        const leaguePage = cover ? leagues.replace(
          "</head>",
          () => `<link rel="preload" as="image" media="(min-width: 620px)" fetchpriority="high" href="/${cover}"></head>`
        ) : leagues;
        this.emitFile({ type: "asset", fileName: "leagues.html", source: markNoindex(leaguePage) });
        const readBoard = async path => JSON.parse(await readFile(join(root, "data", path), "utf8"));
        const board = await readBoard("player_values.json");
        if (!isCurrentValueBoard(board)) throw new Error("Cannot prerender unsupported values");
        const { snapshots } = await readBoard("price-history/index.json");
        const row = twoWeeksBefore(board.asOf, snapshots.filter(entry => isCurrentValueBoard(entry) && /^20\d{10}$/.test(entry.stamp)));
        const old = row && await readBoard(`price-history/${row.stamp}.json`);
        const previous = isCurrentValueBoard(old) && old.asOf === row.asOf ? old.sf : undefined;
        const serif = Object.keys(bundle).find(file => /^assets\/instrument-serif-latin-.*\.woff2$/.test(file));
        for (const page of publicPages(board, previous)) {
          let template = shell;
          if (page.path === "/players") template = shell.replace("<html ", "<html data-ticker ");
          if (page.path === "/tape" && serif) {
            template = shell.replace("</head>", `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${serif}"></head>`);
          }
          const source = injectPageMeta(template, page).replace(slot, () => `<div id="public-preview">${page.html}</div>`);
          if (page.path === "/") index.source = source;
          else this.emitFile({ type: "asset", fileName: page.path.slice(1) + ".html", source });
        }
      },
    },
    async closeBundle() {
      if (renderer) await (await renderer).close();
    },
  };
}
