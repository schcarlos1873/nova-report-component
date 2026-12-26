// Montagem de DOM sem innerHTML para dados (textos sempre via textContent).
type Attrs = Record<string, string | number | boolean | null | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "className") el.className = String(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

/**
 * Aplica CSS a um ShadowRoot/Document por *constructable stylesheet* (não é bloqueado por CSP `style-src` sem
 * `'unsafe-inline'`). Navegadores sem suporte recebem um <style>.
 */
export function adoptCss(target: ShadowRoot | Document, css: string, win: Window & typeof globalThis = window): void {
  const Sheet = (win as unknown as { CSSStyleSheet?: typeof CSSStyleSheet }).CSSStyleSheet;
  if (Sheet && "adoptedStyleSheets" in target && "replaceSync" in Sheet.prototype) {
    try {
      const sheet = new Sheet();
      sheet.replaceSync(css);
      target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
      return;
    } catch {
      /* cai no <style> */
    }
  }
  const doc = target instanceof Document ? target : target.ownerDocument;
  const style = doc.createElement("style");
  style.textContent = css;
  (target instanceof Document ? target.head : target).append(style);
}

/** Ícone SVG estático do próprio pacote (nunca dados do servidor). */
export function icon(markup: string): DocumentFragment {
  const t = document.createElement("template");
  t.innerHTML = markup;
  return t.content;
}
