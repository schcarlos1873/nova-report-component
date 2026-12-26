// @nova-report/core: cliente da API e o Web Component <nova-report-viewer>. Importar este módulo não registra o
// elemento (sem efeitos colaterais); chame `defineNovaReportViewer()` ou importe `@nova-report/core/register`.
export { NovaReportClient, apiBase, fileNameFrom, splitReportPath, type ClientOptions } from "./client";
export { NovaReportError, isAbortError } from "./errors";
export { canAutoRun, isFilled, requestParams, hasDefault } from "./params";
export { topoOrder, dependentsOf, keepValid, emptyValue, defaultCandidates } from "./cascade";
export { LOCALES, resolveLocale, translator, type MessageKey, type Messages } from "./i18n";
export { printCss } from "./print";
export {
  NovaReportViewerElement,
  defineNovaReportViewer,
  TAG_NAME,
  ALL_EXPORTS,
  TOOLBAR_GROUPS,
  type ToolbarGroup,
  type NovaReportEventMap,
} from "./viewer";
export type * from "./types";
