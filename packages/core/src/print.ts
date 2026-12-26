// Impressão das páginas já renderizadas num iframe oculto: não mexe no DOM nem no CSS da página hospedeira.
// Mesmas regras do designer e do portal: um <img> por página (SVG via blob:), `@page` no tamanho real, margem 0.
import { adoptCss } from "./dom";

export function printCss(widthMm: number, heightMm: number): string {
  const mm = (n: number) => +n.toFixed(2);
  return (
    `@page { size: ${mm(widthMm)}mm ${mm(heightMm)}mm; margin: 0; }` +
    `html, body { margin: 0; padding: 0; background: #fff; }` +
    `img { display: block; width: 100%; height: auto; break-after: page; }` +
    `img:last-child { break-after: auto; }`
  );
}

let pending: (() => void) | undefined;

export async function printPages(pagesSvg: string[], widthMm: number, heightMm: number): Promise<void> {
  if (!pagesSvg.length) return;
  pending?.();
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
  document.body.append(frame);
  const urls = pagesSvg.map((svg) => URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
  const cleanup = () => {
    frame.remove();
    urls.forEach((u) => URL.revokeObjectURL(u));
    if (pending === cleanup) pending = undefined;
  };
  pending = cleanup;
  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  if (!win || !doc) {
    cleanup();
    throw new Error("o navegador bloqueou o quadro de impressão");
  }
  adoptCss(doc, printCss(widthMm, heightMm), win as Window & typeof globalThis);
  const loads = urls.map((src) => {
    const img = doc.createElement("img");
    img.alt = "";
    doc.body.append(img);
    return new Promise<void>((resolve) => {
      img.onload = img.onerror = () => resolve();
      img.src = src;
    });
  });
  await Promise.all(loads);
  win.addEventListener("afterprint", () => setTimeout(cleanup, 0));
  win.focus();
  win.print();
}
