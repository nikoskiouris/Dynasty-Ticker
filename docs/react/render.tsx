import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";

const roots = new WeakMap<Element, Root>();

/** Commit before route focus, scroll restoration and the existing navigation handlers run. */
export function renderInto(host: Element, view: ReactNode) {
  let root = roots.get(host);
  if (!root) {
    root = createRoot(host);
    roots.set(host, root);
  }
  flushSync(() => root.render(view));
}

export function unmountFrom(host: Element) {
  const root = roots.get(host);
  if (root) {
    root.unmount();
    roots.delete(host);
  }
}
