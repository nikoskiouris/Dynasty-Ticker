import { basename } from "node:path";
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
    async closeBundle() {
      if (renderer) await (await renderer).close();
    },
  };
}
