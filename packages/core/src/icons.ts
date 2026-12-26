// Ícones (SVG estáticos, do próprio pacote) da barra: mesmo desenho do designer e do portal.
import type { ExportFormat } from "./types";

const svg = (body: string) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ` +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
const sheet = `<path d="M14 2.5H6.5a1.5 1.5 0 0 0-1.5 1.5v16a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14 2.5v5h5"/>`;
const label = (t: string) =>
  `<text x="12" y="17.6" text-anchor="middle" font-size="5.2" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui, sans-serif">${t}</text>`;

export const PRINT_ICON = svg(
  `<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/><path d="M17.5 12h.01"/>`,
);
export const EXPORT_ICONS: Record<ExportFormat, string> = {
  pdf: svg(sheet + label("PDF")),
  csv: svg(sheet + `<path d="M8 11h8"/>` + label("CSV")),
  xlsx: svg(sheet + `<rect x="8" y="11" width="8" height="7" rx="0.8"/><path d="M12 11v7M8 14.5h8"/>`),
  typst: svg(sheet + `<rect x="8" y="10.5" width="8" height="8" rx="1.2"/><path d="M10.3 12.8h3.4M12 12.8v3.6"/>`),
};
export const CHEVRON_UP = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 15 6-6 6 6"/></svg>`;
export const CHEVRON_DOWN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>`;
