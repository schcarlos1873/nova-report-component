// CSS do Shadow DOM. Mesma paleta do portal/designer, exposta como variáveis `--nr-*` (o hospedeiro pode
// definir no elemento ou em qualquer ancestral; o tema escuro só muda o padrão) e partes `::part(toolbar|params|pages|page|error)`.
// As páginas do relatório ficam brancas nos dois temas (papel).
const LIGHT = `
  --_bg: var(--nr-bg, #ffffff); --_panel-2: var(--nr-panel-2, #f8fafc); --_border: var(--nr-border, #e2e8f0); --_border-strong: var(--nr-border-strong, #cbd5e1);
  --_text: var(--nr-text, #0f172a); --_muted: var(--nr-muted, #64748b); --_accent: var(--nr-accent, #2563eb); --_accent-hover: var(--nr-accent-hover, #1d4ed8); --_accent-soft: var(--nr-accent-soft, #dbeafe);
  --_danger: var(--nr-danger, #dc2626); --_error-bg: var(--nr-error-bg, #fef2f2); --_error-border: var(--nr-error-border, #fecaca);
  --_warn-bg: var(--nr-warn-bg, #fffbeb); --_warn-border: var(--nr-warn-border, #fde68a); --_warn-text: var(--nr-warn-text, #92400e);
  --_ok-bg: var(--nr-ok-bg, #f0fdf4); --_ok-border: var(--nr-ok-border, #bbf7d0); --_viewer-bg: var(--nr-viewer-bg, #525659);
  --_pdf: var(--nr-pdf, #b42318); --_xlsx: var(--nr-xlsx, #16803c); color-scheme: light;`;
const DARK = `
  --_bg: var(--nr-bg, #111827); --_panel-2: var(--nr-panel-2, #0f172a); --_border: var(--nr-border, #1f2937); --_border-strong: var(--nr-border-strong, #334155);
  --_text: var(--nr-text, #e2e8f0); --_muted: var(--nr-muted, #94a3b8); --_accent: var(--nr-accent, #3b82f6); --_accent-hover: var(--nr-accent-hover, #60a5fa); --_accent-soft: var(--nr-accent-soft, #1e3a8a);
  --_danger: var(--nr-danger, #f87171); --_error-bg: var(--nr-error-bg, #2a1215); --_error-border: var(--nr-error-border, #7f1d1d);
  --_warn-bg: var(--nr-warn-bg, #2a2110); --_warn-border: var(--nr-warn-border, #78350f); --_warn-text: var(--nr-warn-text, #fcd34d);
  --_ok-bg: var(--nr-ok-bg, #0f2418); --_ok-border: var(--nr-ok-border, #14532d); --_viewer-bg: var(--nr-viewer-bg, #2b2f33);
  --_pdf: var(--nr-pdf, #f87171); --_xlsx: var(--nr-xlsx, #4ade80); color-scheme: dark;`;

export const VIEWER_CSS = `
:host { ${LIGHT}
  display: flex; flex-direction: column; position: relative; height: var(--nr-height, 600px); min-height: 320px; overflow: hidden;
  background: var(--_bg); color: var(--_text); border: 1px solid var(--_border); border-radius: var(--nr-radius, 6px);
  font-family: var(--nr-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif); font-size: 13px;
  box-sizing: border-box; }
:host([theme='dark']) { ${DARK} }
@media (prefers-color-scheme: dark) { :host(:not([theme='light'])) { ${DARK} } }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
button, input, select { font: inherit; color: var(--_text); }
button { padding: 4px 10px; border-radius: 6px; border: 1px solid var(--_border-strong); background: var(--_bg); cursor: pointer; white-space: nowrap; line-height: 1.3; }
button:hover:not(:disabled) { border-color: var(--_accent); }
button:disabled { opacity: .55; cursor: not-allowed; }
button:focus-visible, input:focus-visible, li:focus-visible { outline: 2px solid var(--_accent); outline-offset: 1px; }
button.primary { background: var(--_accent); border-color: var(--_accent); color: #fff; }
button.primary:hover:not(:disabled) { background: var(--_accent-hover); }
button.link { border: none; background: none; color: var(--_accent); padding: 0 4px; }
input { padding: 4px 6px; border: 1px solid var(--_border-strong); border-radius: 5px; background: var(--_bg); }
input[type='checkbox'] { width: auto; padding: 0; }
.muted { color: var(--_muted); } .small { font-size: 11px; } .spacer { flex: 1; }

.param-bar { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; padding: 8px 16px; border-bottom: 1px solid var(--_border); }
.param-bar[hidden] { display: none; }
.param { display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: var(--_muted); }
.param input:not([type='checkbox']) { width: 170px; }
.toggle-params { align-self: center; padding: 3px 5px; display: inline-flex; }

.toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px 16px; border-bottom: 1px solid var(--_border); }
.toolbar [hidden] { display: none !important; }
.sep { width: 1px; height: 20px; background: var(--_border); margin: 0 6px; }
.sep.tight { margin: 0 2px; }
.page-indicator { display: inline-flex; align-items: center; gap: 4px; }
.page-indicator input { width: 52px; text-align: center; }
.zoom-label { min-width: 42px; text-align: center; font-variant-numeric: tabular-nums; }
button.tool-icon { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 28px; padding: 0; border: 1px solid transparent; background: none; border-radius: 4px; }
button.tool-icon + button.tool-icon { margin-left: -4px; }
button.tool-icon:hover:not(:disabled) { background: var(--_accent-soft); border-color: transparent; }
button.tool-icon:disabled { opacity: .45; }
button.tool-icon.working { opacity: 1; animation: nr-pulse 1s ease-in-out infinite; }
@keyframes nr-pulse { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { button.tool-icon.working { animation: none; } }
button.fmt-pdf { color: var(--_pdf); } button.fmt-xlsx { color: var(--_xlsx); }

.error { margin: 0; padding: 10px 16px; background: var(--_error-bg); color: var(--_danger); white-space: pre-wrap; border-bottom: 1px solid var(--_error-border); font-family: inherit; }
.warnings { padding: 4px 16px; background: var(--_warn-bg); color: var(--_warn-text); font-size: 12px; border-bottom: 1px solid var(--_warn-border); }
.warnings ul { margin: 4px 0; }
.flash { display: flex; justify-content: space-between; align-items: center; padding: 4px 16px; background: var(--_ok-bg); border-bottom: 1px solid var(--_ok-border); font-size: 12px; }
[hidden] { display: none !important; }

.pages { flex: 1; overflow: auto; padding: 24px; display: flex; flex-direction: column; align-items: center; gap: 20px; background: var(--_viewer-bg); }
.pages.busy .page { opacity: .6; transition: opacity .2s; }
.page { background: #fff; box-shadow: 0 4px 18px rgba(0,0,0,.45); flex: none; }
.page.current { outline: 2px solid var(--_accent); }
.page img { display: block; width: 100%; height: auto; user-select: none; }
.hint { color: #e2e8f0; margin: 48px 0; }

.picker { position: relative; display: flex; flex-direction: column; gap: 2px; }
.picker-btn { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 200px; padding: 4px 8px; text-align: left; }
.picker-btn.error { border-color: var(--_danger); }
.picker-summary { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.picker-pop { position: absolute; top: calc(100% + 2px); left: 0; z-index: 40; width: 280px; background: var(--_bg); border: 1px solid var(--_border-strong); border-radius: 8px; box-shadow: 0 12px 30px rgba(15,23,42,.2); padding: 6px; display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--_text); }
.picker-pop input.picker-search { width: 100%; }
.picker-actions { display: flex; justify-content: space-between; padding: 0 2px; }
.picker-pop ul { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow: auto; }
.picker-pop li { display: flex; align-items: center; gap: 8px; padding: 4px 6px; border-radius: 4px; cursor: pointer; }
.picker-pop li:hover, .picker-pop li:focus-visible { background: var(--_accent-soft); outline: none; }
.picker-pop ul:not([aria-multiselectable='true']) li[aria-selected='true'] { background: var(--_accent-soft); font-weight: 600; }
.picker-pop li input { margin: 0; flex: none; }
.picker-note { margin: 0; padding: 0 2px; }
.picker-error { color: var(--_danger); font-size: 11px; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`;
