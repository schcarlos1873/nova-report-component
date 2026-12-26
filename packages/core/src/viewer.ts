// <nova-report-viewer>: visualizador de relatórios do nova-report-server para embutir em qualquer página.
// Porte em DOM puro do visualizador do portal (nova-report-server/web/src/features/viewer/ReportViewer.tsx):
// mesmas regras de parâmetros (cascata, execução automática), paginação, zoom, impressão e exportação.
//
// Segurança: as páginas SVG são exibidas com <img src="blob:..."> (não executam script nem seguem links); textos
// vindos do servidor entram sempre por textContent.
import { defaultCandidates, dependentsOf, emptyValue, keepValid, topoOrder } from "./cascade";
import { NovaReportClient } from "./client";
import { adoptCss, h, icon } from "./dom";
import { NovaReportError, isAbortError } from "./errors";
import { translator, type Messages, type Translate } from "./i18n";
import { CHEVRON_DOWN, CHEVRON_UP, EXPORT_ICONS, PRINT_ICON } from "./icons";
import { canAutoRun, requestParams } from "./params";
import { Picker, type ListState } from "./picker";
import { printPages } from "./print";
import { VIEWER_CSS } from "./styles";
import type { ExportFormat, ExportedFile, ParameterDef, ParameterValuesMap, PreviewResult, ReportSummary, TokenProvider } from "./types";

export const TAG_NAME = "nova-report-viewer";
export const ALL_EXPORTS: ExportFormat[] = ["pdf", "xlsx", "csv", "typst"];
export const TOOLBAR_GROUPS = ["nav", "zoom", "refresh", "print", "export"] as const;
export type ToolbarGroup = (typeof TOOLBAR_GROUPS)[number];
const EXPORT_LABEL: Record<ExportFormat, string> = { pdf: "PDF", xlsx: "Excel", csv: "CSV", typst: "Typst" };

/** Detalhes dos eventos `nr-*` (todos `bubbles` + `composed`). */
export interface NovaReportEventMap {
  "nr-ready": { reportId: string; report: ReportSummary | null; parameters: ParameterDef[] };
  "nr-render": { reportId: string; pageCount: number; renderTimeMs: number; warnings: string[]; executionId: string | null; result: PreviewResult };
  "nr-error": { error: NovaReportError | Error; phase: "load" | "render" | "export" | "print" | "values" };
  "nr-parameters-change": { values: ParameterValuesMap };
  /** Cancelável: `preventDefault()` impede o download automático (o hospedeiro usa `blob`). */
  "nr-export": ExportedFile;
  "nr-page-change": { page: number; pageCount: number };
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function readableError(e: unknown, t: Translate): string {
  if (e instanceof NovaReportError) {
    if (e.code === "busy") return t("pv.busyServer");
    const issues = e.issues.map((i) => `• ${i.path ? i.path + ": " : ""}${i.message}`);
    return [e.message, ...issues].join("\n");
  }
  return e instanceof Error ? e.message : String(e);
}

export class NovaReportViewerElement extends HTMLElement {
  static get observedAttributes() {
    return ["server-url", "report-id", "report", "folder", "locale", "toolbar", "exports", "hide-parameters", "auto-run"];
  }

  // ---- propriedades públicas
  private _getToken: TokenProvider | undefined;
  private _parameters: ParameterValuesMap = {};
  private _fixed: ParameterValuesMap = {};
  private _messages: Partial<Messages> | undefined;

  // ---- estado
  private client: NovaReportClient | null = null;
  private currentId = "";
  private reportInfo: ReportSummary | null = null;
  private defs: ParameterDef[] = [];
  private values: ParameterValuesMap = {};
  private lists: Record<string, ListState> = {};
  private listSeq: Record<string, number> = {};
  private pickers = new Map<string, Picker>();
  private result: PreviewResult | undefined;
  private pageUrls: string[] = [];
  private page = 1;
  private zoom = 1;
  private busy = false;
  private exporting: ExportFormat | null = null;
  private loadSeq = 0;
  private runSeq = 0;
  private loadAbort: AbortController | null = null;
  private runAbort: AbortController | null = null;
  private loadQueued = false;
  /** A última carga (definição + parâmetros) terminou bem. */
  private loaded = false;
  private paramsOpen = true;
  private parentTimer: ReturnType<typeof setTimeout> | undefined;
  private t: Translate = translator("pt-BR");

  // ---- DOM
  private readonly paramBar: HTMLFormElement;
  private readonly toolbarEl: HTMLDivElement;
  private readonly errorBox: HTMLPreElement;
  private readonly flashBox: HTMLDivElement;
  private readonly warnBox: HTMLDetailsElement;
  private readonly pagesBox: HTMLDivElement;
  private readonly hint: HTMLParagraphElement;
  private readonly el: Record<string, HTMLElement> = {};

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    adoptCss(root, VIEWER_CSS);
    this.paramBar = h("form", { className: "param-bar", part: "params", id: "params", hidden: true });
    this.toolbarEl = h("div", { className: "toolbar", part: "toolbar", role: "toolbar" });
    this.errorBox = h("pre", { className: "error", part: "error", role: "alert", hidden: true });
    this.flashBox = h("div", { className: "flash", role: "status", hidden: true });
    this.warnBox = h("details", { className: "warnings", hidden: true });
    this.hint = h("p", { className: "hint" });
    this.pagesBox = h("div", { className: "pages", part: "pages" }, this.hint);
    root.append(this.paramBar, this.toolbarEl, this.errorBox, this.flashBox, this.warnBox, this.pagesBox);
    this.paramBar.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.refresh();
    });
    this.pagesBox.addEventListener("scroll", () => this.onScroll(), { passive: true });
    this.buildToolbar();
  }

  // ===================== API pública =====================

  /** Fornece o token de cada requisição (e um novo após 401, com `forceRefresh`). */
  get getToken(): TokenProvider | undefined {
    return this._getToken;
  }
  set getToken(fn: TokenProvider | undefined) {
    const first = !this._getToken && !!fn;
    this._getToken = fn;
    // trocar a função não recarrega (o cliente sempre chama a atual); só tenta de novo se a carga falhou
    if (first || !this.loaded) this.queueLoad();
  }

  /** Valores iniciais dos parâmetros (o usuário pode alterar na barra). */
  get parameters(): ParameterValuesMap {
    return { ...this._parameters };
  }
  set parameters(v: ParameterValuesMap | null | undefined) {
    if (sameJson(v ?? {}, this._parameters)) return;
    this._parameters = { ...(v ?? {}) };
    this.queueLoad();
  }

  /** Parâmetros fixos: sempre enviados e ocultos na barra (ex.: empresa do usuário logado). */
  get fixedParameters(): ParameterValuesMap {
    return { ...this._fixed };
  }
  set fixedParameters(v: ParameterValuesMap | null | undefined) {
    if (sameJson(v ?? {}, this._fixed)) return;
    this._fixed = { ...(v ?? {}) };
    this.queueLoad();
  }

  /** Sobrescreve textos (chaves `pv.*`/`pp.*`). */
  get messages(): Partial<Messages> | undefined {
    return this._messages;
  }
  set messages(m: Partial<Messages> | undefined) {
    this._messages = m;
    this.applyLocale();
  }

  // Propriedades que refletem os atributos (frameworks como React 19 e Angular atribuem propriedades).
  get serverUrl(): string | null {
    return this.getAttribute("server-url");
  }
  set serverUrl(v: string | null | undefined) {
    this.reflect("server-url", v);
  }
  get reportId(): string | null {
    return this.getAttribute("report-id");
  }
  set reportId(v: string | null | undefined) {
    this.reflect("report-id", v);
  }
  get report(): string | null {
    return this.getAttribute("report");
  }
  set report(v: string | null | undefined) {
    this.reflect("report", v);
  }
  get folder(): string | null {
    return this.getAttribute("folder");
  }
  set folder(v: string | null | undefined) {
    this.reflect("folder", v);
  }
  get locale(): string | null {
    return this.getAttribute("locale");
  }
  set locale(v: string | null | undefined) {
    this.reflect("locale", v);
  }
  get theme(): string | null {
    return this.getAttribute("theme");
  }
  set theme(v: string | null | undefined) {
    this.reflect("theme", v);
  }
  /** Grupos da barra (`nav,zoom,refresh,print,export`) ou `none`. */
  get toolbar(): string | null {
    return this.getAttribute("toolbar");
  }
  set toolbar(v: string | readonly string[] | null | undefined) {
    this.reflect("toolbar", Array.isArray(v) ? v.join(",") : (v as string | null | undefined));
  }
  /** Formatos de exportação (`pdf,xlsx,csv,typst`). */
  get exports(): string | null {
    return this.getAttribute("exports");
  }
  set exports(v: string | readonly string[] | null | undefined) {
    this.reflect("exports", Array.isArray(v) ? v.join(",") : (v as string | null | undefined));
  }
  get hideParameters(): boolean {
    return this.hasAttribute("hide-parameters");
  }
  set hideParameters(v: boolean) {
    this.toggleAttribute("hide-parameters", !!v);
  }
  get autoRun(): boolean {
    return this.getAttribute("auto-run") !== "false";
  }
  set autoRun(v: boolean) {
    if (v) this.removeAttribute("auto-run");
    else this.setAttribute("auto-run", "false");
  }

  private reflect(name: string, v: string | null | undefined) {
    if (v === null || v === undefined || v === "") this.removeAttribute(name);
    else this.setAttribute(name, String(v));
  }

  /** Valores atuais (barra + fixos) enviados ao servidor. */
  get currentParameters(): ParameterValuesMap {
    return requestParams({ ...this.values, ...this._fixed });
  }
  get pageCount(): number {
    return this.result?.pageCount ?? 0;
  }
  get currentPage(): number {
    return this.page;
  }

  /** Renderiza de novo com os valores atuais. */
  async refresh(): Promise<void> {
    if (!this.client || !this.currentId) return;
    const id = ++this.runSeq;
    this.runAbort?.abort();
    const ctrl = (this.runAbort = new AbortController());
    this.setBusy(true);
    try {
      const r = await this.client.preview(this.currentId, this.currentParameters, ctrl.signal);
      if (id !== this.runSeq) return;
      this.setResult(r);
      this.showError(undefined);
      this.emit("nr-render", {
        reportId: this.currentId,
        pageCount: r.pageCount,
        renderTimeMs: r.renderTimeMs,
        warnings: r.warnings,
        executionId: r.executionId ?? null,
        result: r,
      });
    } catch (e) {
      if (id === this.runSeq && !isAbortError(e)) this.fail(e, "render");
    } finally {
      if (id === this.runSeq) this.setBusy(false);
    }
  }

  /** Abre a caixa de impressão do navegador com as páginas renderizadas. */
  async print(): Promise<void> {
    if (!this.result) return;
    try {
      await printPages(this.result.pagesSvg, this.result.pageWidthMm, this.result.pageHeightMm);
    } catch (e) {
      this.fail(e, "print", `${this.t("pv.print")}: `);
    }
  }

  /** Gera o arquivo no servidor. Baixa automaticamente, salvo se `nr-export` for cancelado. */
  async export(format: ExportFormat): Promise<ExportedFile | undefined> {
    if (!this.client || !this.currentId || this.exporting) return undefined;
    this.exporting = format;
    this.updateToolbar();
    this.flash(undefined);
    try {
      const file = await this.client.render(this.currentId, format, this.currentParameters);
      const proceed = this.emit("nr-export", file, true);
      if (proceed) saveBlob(file.blob, file.fileName);
      this.flash(this.t("pv.exported", { file: file.fileName, kb: (file.blob.size / 1024).toFixed(0) }));
      this.showError(undefined);
      return file;
    } catch (e) {
      this.fail(e, "export", `${this.t("pv.export", { format: EXPORT_LABEL[format] })}: `);
      return undefined;
    } finally {
      this.exporting = null;
      this.updateToolbar();
    }
  }

  goToPage(n: number): void {
    const shown = this.pageUrls.length;
    const p = Math.min(Math.max(1, Math.floor(n) || 1), Math.max(1, shown));
    this.setPage(p);
    this.pagesBox.querySelector(`[data-page="${p}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /** Zoom (0,3 a 3) ou `"fit"` (largura da área). */
  setZoom(z: number | "fit"): void {
    const pageW = ((this.result?.pageWidthMm ?? 210) * 96) / 25.4;
    const value = z === "fit" ? (this.pagesBox.clientWidth - 64) / pageW : z;
    this.zoom = Math.min(3, Math.max(0.3, +(+value || 1).toFixed(2)));
    this.layoutPages();
    this.updateToolbar();
  }

  /** Recarrega definição do relatório e parâmetros (ex.: depois de publicar uma versão nova). */
  reload(): void {
    this.queueLoad(true);
  }

  // ===================== ciclo de vida =====================

  connectedCallback() {
    // Propriedades atribuídas antes do registro do elemento ficam como "own properties" e escondem os
    // setters da classe: reaplica (padrão "lazy properties" dos Web Components).
    for (const prop of ["getToken", "parameters", "fixedParameters", "messages", "serverUrl", "reportId", "report", "folder", "locale", "theme", "toolbar", "exports", "hideParameters", "autoRun"] as const) {
      if (Object.prototype.hasOwnProperty.call(this, prop)) {
        const v = (this as Record<string, unknown>)[prop];
        delete (this as Record<string, unknown>)[prop];
        (this as Record<string, unknown>)[prop] = v;
      }
    }
    this.applyLocale();
    this.queueLoad();
  }

  disconnectedCallback() {
    this.loadAbort?.abort();
    this.runAbort?.abort();
    clearTimeout(this.parentTimer);
    this.pickers.forEach((p) => p.destroy());
    this.revokePages();
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null) {
    if (old === value) return;
    switch (name) {
      case "locale":
        this.applyLocale();
        break;
      case "toolbar":
      case "exports":
        this.buildToolbar();
        break;
      case "hide-parameters":
        this.renderParamBar();
        break;
      case "auto-run":
        break;
      default:
        this.queueLoad();
    }
  }

  // ===================== carga =====================

  private queueLoad(force = false) {
    if (force) this.client = null;
    if (this.loadQueued) return;
    this.loadQueued = true;
    queueMicrotask(() => {
      this.loadQueued = false;
      if (this.isConnected) void this.load();
    });
  }

  private async load() {
    const id = ++this.loadSeq;
    this.loadAbort?.abort();
    this.runAbort?.abort();
    this.runSeq++;
    const ctrl = (this.loadAbort = new AbortController());
    const server = this.getAttribute("server-url")?.trim();
    const reportId = this.getAttribute("report-id")?.trim();
    const reportName = this.getAttribute("report")?.trim();
    this.resetView();
    this.loaded = false;
    if (!server) return this.setHint(this.t("pv.noServer"));
    if (!reportId && !reportName) return this.setHint(this.t("pv.noReport"));
    try {
      this.client = new NovaReportClient({ serverUrl: server, getToken: (ctx) => this._getToken?.(ctx) ?? null });
      this.setHint(this.t("pv.rendering"));
      this.reportInfo = reportId ? null : await this.client.findReport(reportName!, this.getAttribute("folder") ?? undefined, ctrl.signal);
      this.currentId = reportId || this.reportInfo!.id;
      const defs = await this.client.parameters(this.currentId, ctrl.signal);
      if (id !== this.loadSeq) return;
      this.defs = defs;
      const initial: ParameterValuesMap = {};
      for (const p of defs) if (p.name in this._parameters) initial[p.name] = this._parameters[p.name];
      this.values = initial;
      this.renderParamBar();
      this.loaded = true;
      this.emit("nr-ready", { reportId: this.currentId, report: this.reportInfo, parameters: defs });
      await this.loadLists(topoOrder(this.visibleDefs()), true);
      if (id !== this.loadSeq) return;
      const auto = this.getAttribute("auto-run") !== "false";
      if (auto && canAutoRun(this.visibleDefs(), this.values)) await this.refresh();
      else this.setHint(this.t("pv.waitParams"));
    } catch (e) {
      if (id === this.loadSeq && !isAbortError(e)) {
        this.setHint("");
        this.fail(e, "load");
      }
    }
  }

  /** Parâmetros exibidos na barra (os fixos ficam de fora). */
  private visibleDefs(): ParameterDef[] {
    return this.defs.filter((p) => !(p.name in this._fixed));
  }

  private async loadLists(targets: ParameterDef[], initial: boolean) {
    if (!this.client) return;
    const loadId = this.loadSeq;
    for (const p of targets) {
      if (!p.availableValues) continue;
      const my = (this.listSeq[p.name] = (this.listSeq[p.name] ?? 0) + 1);
      this.setList(p, { status: "loading", options: this.lists[p.name]?.options ?? [] });
      try {
        const res = await this.client.parameterValues(this.currentId, p.name, this.currentParameters);
        if (my !== this.listSeq[p.name] || loadId !== this.loadSeq) return;
        const options = res.values;
        this.setList(p, res.waitingFor.length ? { status: "waiting", options: [], waitingFor: res.waitingFor } : { status: "ready", options, truncated: res.truncated });
        const cur = this.values[p.name];
        const allowed = options.map((o) => o.value);
        let next: unknown;
        if (cur === undefined && initial) {
          const wanted = defaultCandidates(p).map(String);
          const picked = allowed.filter((v) => wanted.includes(String(v)));
          next = p.multiValue ? picked : (picked[0] ?? null);
        } else {
          next = keepValid(p, cur ?? emptyValue(p), allowed);
        }
        this.values = { ...this.values, [p.name]: next };
        this.pickers.get(p.name)?.update(this.lists[p.name], next);
      } catch (e) {
        if (my !== this.listSeq[p.name]) return;
        this.setList(p, { status: "error", options: [], error: readableError(e, this.t) });
        this.emit("nr-error", { error: e as Error, phase: "values" });
      }
    }
  }

  private setList(p: ParameterDef, s: ListState) {
    this.lists = { ...this.lists, [p.name]: s };
    this.pickers.get(p.name)?.update(s, this.values[p.name]);
  }

  /** Mudança feita pelo usuário: limpa os dependentes e recarrega as listas deles. */
  private changeParam(p: ParameterDef, v: unknown) {
    const deps = dependentsOf(this.visibleDefs(), p.name);
    const next = { ...this.values, [p.name]: v };
    for (const d of deps) next[d.name] = emptyValue(d);
    this.values = next;
    this.pickers.get(p.name)?.update(this.lists[p.name], v);
    for (const d of deps) this.pickers.get(d.name)?.update(this.lists[d.name], next[d.name]);
    this.emit("nr-parameters-change", { values: this.currentParameters });
    if (!deps.length) return;
    clearTimeout(this.parentTimer);
    this.parentTimer = setTimeout(() => void this.loadLists(deps, false), p.availableValues ? 0 : 400);
  }

  // ===================== renderização da interface =====================

  private applyLocale() {
    this.t = translator(this.getAttribute("locale") ?? navigator.language, this._messages);
    this.buildToolbar();
    this.renderParamBar();
    this.toolbarEl.setAttribute("aria-label", this.t("pv.toolbar"));
    this.paramBar.setAttribute("aria-label", this.t("pv.params"));
  }

  private resetView() {
    this.defs = [];
    this.values = {};
    this.lists = {};
    this.reportInfo = null;
    this.currentId = "";
    this.result = undefined;
    this.page = 1;
    this.revokePages();
    this.renderParamBar();
    this.showError(undefined);
    this.flash(undefined);
    this.renderWarnings();
    this.updateToolbar();
  }

  private renderParamBar() {
    this.pickers.forEach((p) => p.destroy());
    this.pickers.clear();
    const bar = this.paramBar;
    bar.replaceChildren();
    const defs = this.visibleDefs();
    const hidden = this.hasAttribute("hide-parameters") || !defs.length;
    bar.hidden = hidden || !this.paramsOpen;
    if (hidden) {
      this.updateToolbar();
      return;
    }
    const t = this.t;
    for (const p of defs) {
      const caption = `${p.label || p.name}${p.required ? " *" : ""}${p.multiValue ? (p.availableValues ? t("pv.multi") : " (,)") : ""}`;
      if (p.availableValues) {
        const picker = new Picker(p, t, (v) => this.changeParam(p, v));
        picker.update(this.lists[p.name], this.values[p.name]);
        this.pickers.set(p.name, picker);
        bar.append(h("div", { className: "param", role: "group", "aria-label": p.label || p.name }, h("span", {}, caption), picker.root));
      } else {
        bar.append(h("label", { className: "param" }, h("span", {}, caption), this.paramInput(p)));
      }
    }
    bar.append(h("button", { type: "submit", className: "primary" }, t("pv.apply")), h("span", { className: "spacer" }));
    const hide = h("button", { type: "button", className: "toggle-params", title: t("pv.hideParams"), "aria-label": t("pv.hideParams"), "aria-expanded": "true", "aria-controls": "params" }, icon(CHEVRON_UP));
    hide.addEventListener("click", () => this.toggleParams(false));
    bar.append(hide);
    this.updateToolbar();
  }

  private toggleParams(open: boolean) {
    this.paramsOpen = open;
    this.paramBar.hidden = !open;
    this.updateToolbar();
  }

  private paramInput(p: ParameterDef): HTMLInputElement {
    const value = this.values[p.name];
    // como no portal: mostra o padrão só quando é uma data literal (padrões como "today" o servidor resolve)
    const shown = value ?? (typeof p.defaultValue === "string" && /^\d{4}-\d{2}-\d{2}/.test(p.defaultValue) ? p.defaultValue : "");
    const input = h("input", { name: p.name, title: p.name });
    switch (p.type) {
      case "bool":
        input.type = "checkbox";
        input.checked = value === true;
        input.addEventListener("change", () => this.changeParam(p, input.checked));
        return input;
      case "date":
        input.type = "date";
        break;
      case "datetime":
        input.type = "datetime-local";
        input.step = "1";
        break;
      case "int":
      case "float":
        input.type = "number";
        input.step = p.type === "int" ? "1" : "0.01";
        break;
    }
    input.value = Array.isArray(shown) ? shown.join(", ") : String(shown);
    input.addEventListener("input", () => {
      const raw = input.value;
      let v: unknown;
      if (p.type === "int" || p.type === "float") v = raw === "" ? null : Number(raw);
      else if (p.type === "date" || p.type === "datetime") v = raw || null;
      else v = p.multiValue ? raw.split(",").map((x) => x.trim()).filter(Boolean) : raw;
      this.changeParam(p, v);
    });
    return input;
  }

  private buildToolbar() {
    const t = this.t;
    const tb = this.toolbarEl;
    tb.replaceChildren();
    const attr = this.getAttribute("toolbar");
    tb.hidden = attr === "none";
    const groups = new Set<string>(attr && attr !== "none" ? attr.split(",").map((s) => s.trim()) : TOOLBAR_GROUPS);
    const exports = (this.getAttribute("exports") ?? ALL_EXPORTS.join(","))
      .split(",")
      .map((s) => s.trim() as ExportFormat)
      .filter((f) => ALL_EXPORTS.includes(f));
    const btn = (key: string, label: string, content: Node | string, onClick: () => void, cls = "") => {
      const b = h("button", { type: "button", title: label, "aria-label": label, className: cls }, content);
      b.addEventListener("click", onClick);
      this.el[key] = b;
      return b;
    };
    const parts: Node[] = [];
    if (groups.has("nav")) {
      const input = h("input", { type: "number", min: 1, "aria-label": t("pv.page") });
      input.addEventListener("change", () => this.goToPage(Number(input.value)));
      this.el.pageInput = input;
      this.el.pageTotal = h("span", {});
      parts.push(
        btn("first", t("pv.firstPage"), "⏮", () => this.goToPage(1)),
        btn("prev", t("pv.prevPage"), "◀", () => this.goToPage(this.page - 1)),
        h("span", { className: "page-indicator" }, t("pv.page"), input, t("pv.of"), this.el.pageTotal),
        btn("next", t("pv.nextPage"), "▶", () => this.goToPage(this.page + 1)),
        btn("last", t("pv.lastPage"), "⏭", () => this.goToPage(this.pageUrls.length)),
        h("span", { className: "sep" }),
      );
    }
    if (groups.has("zoom")) {
      this.el.zoomLabel = h("span", { className: "zoom-label" });
      parts.push(
        btn("zoomOut", t("pv.zoomOut"), "−", () => this.setZoom(this.zoom - 0.1)),
        this.el.zoomLabel,
        btn("zoomIn", t("pv.zoomIn"), "+", () => this.setZoom(this.zoom + 0.1)),
        btn("fit", t("pv.fit"), t("pv.fit"), () => this.setZoom("fit")),
        h("span", { className: "sep" }),
      );
    }
    if (groups.has("refresh")) {
      const b = btn("refresh", t("pv.refreshTip"), t("pv.refresh"), () => void this.refresh());
      b.removeAttribute("aria-label");
      parts.push(b);
    }
    parts.push(h("span", { className: "spacer" }));
    this.el.stats = h("span", { className: "muted small" });
    parts.push(this.el.stats);
    if (groups.has("print")) {
      parts.push(btn("print", t("pv.print"), icon(PRINT_ICON), () => void this.print(), "tool-icon"));
      if (groups.has("export") && exports.length) parts.push(h("span", { className: "sep tight" }));
    }
    if (groups.has("export")) {
      for (const f of exports) {
        parts.push(btn(`export-${f}`, t("pv.export", { format: EXPORT_LABEL[f] }), icon(EXPORT_ICONS[f]), () => void this.export(f), `tool-icon fmt-${f}`));
      }
    }
    const show = btn("showParams", t("pv.showParams"), icon(CHEVRON_DOWN), () => this.toggleParams(true), "toggle-params");
    show.setAttribute("aria-expanded", "false");
    show.setAttribute("aria-controls", "params");
    parts.push(show);
    tb.append(...parts);
    this.updateToolbar();
  }

  private updateToolbar() {
    const e = this.el;
    const shown = this.pageUrls.length;
    const anyBusy = this.busy || !!this.exporting;
    const set = (k: string, disabled: boolean) => {
      const b = e[k] as HTMLButtonElement | undefined;
      if (b) b.disabled = disabled;
    };
    set("first", this.page <= 1);
    set("prev", this.page <= 1);
    set("next", this.page >= shown);
    set("last", this.page >= shown);
    set("refresh", this.busy || !this.currentId);
    set("print", !this.result || this.busy);
    if (e.pageInput) {
      const i = e.pageInput as HTMLInputElement;
      i.value = String(this.page);
      i.max = String(Math.max(1, shown));
    }
    if (e.pageTotal) e.pageTotal.textContent = this.result ? String(this.result.pageCount) : "–";
    if (e.zoomLabel) e.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
    if (e.stats) {
      e.stats.textContent = this.busy ? this.t("pv.rendering") : this.result ? `${this.result.renderTimeMs} ms` : "";
      e.stats.title = this.result
        ? this.t("pv.stats", { data: this.result.stats.dataMs, layout: this.result.stats.layoutMs, compile: this.result.stats.compileMs })
        : "";
    }
    for (const f of ALL_EXPORTS) {
      const b = e[`export-${f}`] as HTMLButtonElement | undefined;
      if (!b || !b.isConnected) continue;
      const working = this.exporting === f;
      const label = working ? this.t("pv.exporting", { format: EXPORT_LABEL[f] }) : this.t("pv.export", { format: EXPORT_LABEL[f] });
      b.disabled = anyBusy || !this.currentId;
      b.classList.toggle("working", working);
      b.title = label;
      b.setAttribute("aria-label", label);
      b.setAttribute("aria-busy", String(working));
    }
    if (e.showParams) {
      const hasBar = !this.hasAttribute("hide-parameters") && this.visibleDefs().length > 0;
      e.showParams.hidden = !hasBar || this.paramsOpen;
    }
  }

  private setBusy(b: boolean) {
    this.busy = b;
    this.pagesBox.classList.toggle("busy", b);
    this.pagesBox.setAttribute("aria-busy", String(b));
    const submit = this.paramBar.querySelector<HTMLButtonElement>("button[type=submit]");
    if (submit) submit.disabled = b;
    if (b && !this.result) this.setHint(this.t("pv.rendering"));
    this.updateToolbar();
  }

  private setResult(r: PreviewResult) {
    this.revokePages();
    this.result = r;
    this.pageUrls = r.pagesSvg.map((svg) => URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
    this.hint.remove();
    const frag = document.createDocumentFragment();
    this.pageUrls.forEach((url, i) => {
      const img = h("img", { src: url, alt: this.t("pv.pageAlt", { n: i + 1, total: r.pageCount }), draggable: "false" });
      frag.append(h("div", { className: "page", part: "page", "data-page": i + 1 }, img));
    });
    this.pagesBox.append(frag);
    this.page = Math.min(Math.max(1, this.page), Math.max(1, r.pageCount));
    this.layoutPages();
    this.renderWarnings();
    this.updateToolbar();
  }

  private layoutPages() {
    const w = (((this.result?.pageWidthMm ?? 210) * 96) / 25.4) * this.zoom;
    const hgt = (((this.result?.pageHeightMm ?? 297) * 96) / 25.4) * this.zoom;
    this.pagesBox.querySelectorAll<HTMLElement>(".page").forEach((p) => {
      p.style.width = `${w}px`;
      p.style.minHeight = `${hgt}px`;
      p.classList.toggle("current", Number(p.dataset.page) === this.page);
    });
  }

  private revokePages() {
    this.pageUrls.forEach((u) => URL.revokeObjectURL(u));
    this.pageUrls = [];
    this.pagesBox.querySelectorAll(".page").forEach((p) => p.remove());
  }

  private setHint(text: string) {
    if (this.result) return;
    this.hint.textContent = text;
    if (!this.hint.isConnected) this.pagesBox.prepend(this.hint);
  }

  private renderWarnings() {
    const w = this.result?.warnings ?? [];
    this.warnBox.hidden = !w.length;
    this.warnBox.replaceChildren(h("summary", {}, this.t("pv.warnings", { n: w.length })), h("ul", {}, ...w.map((x) => h("li", {}, x))));
  }

  private onScroll() {
    const el = this.pagesBox;
    const pages = Array.from(el.querySelectorAll<HTMLElement>("[data-page]"));
    const mid = el.scrollTop + el.clientHeight / 3;
    const current = pages.find((p) => p.offsetTop + p.offsetHeight > mid);
    if (current) this.setPage(Number(current.dataset.page));
  }

  private setPage(p: number) {
    if (p === this.page) return;
    this.page = p;
    this.layoutPages();
    this.updateToolbar();
    this.emit("nr-page-change", { page: p, pageCount: this.pageCount });
  }

  private showError(msg: string | undefined) {
    this.errorBox.hidden = !msg;
    this.errorBox.textContent = msg ?? "";
  }

  private flash(msg: string | undefined) {
    this.flashBox.hidden = !msg;
    this.flashBox.replaceChildren();
    if (!msg) return;
    const close = h("button", { type: "button", className: "link", "aria-label": this.t("pv.close") }, "×");
    close.addEventListener("click", () => this.flash(undefined));
    this.flashBox.append(h("span", {}, msg), close);
  }

  private fail(e: unknown, phase: NovaReportEventMap["nr-error"]["phase"], prefix = "") {
    this.showError(prefix + readableError(e, this.t));
    this.emit("nr-error", { error: e instanceof Error ? e : new Error(String(e)), phase });
  }

  private emit<K extends keyof NovaReportEventMap>(type: K, detail: NovaReportEventMap[K], cancelable = false): boolean {
    return this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true, cancelable }));
  }
}

/** Registra `<nova-report-viewer>` (idempotente; pode ser chamado por vários pacotes). */
export function defineNovaReportViewer(tag = TAG_NAME): typeof NovaReportViewerElement {
  if (typeof customElements === "undefined") return NovaReportViewerElement;
  const existing = customElements.get(tag);
  if (existing) return existing as typeof NovaReportViewerElement;
  // uma subclasse por nome: o mesmo construtor não pode ser registrado com dois nomes
  const cls = tag === TAG_NAME ? NovaReportViewerElement : class extends NovaReportViewerElement {};
  customElements.define(tag, cls);
  return cls;
}

declare global {
  interface HTMLElementTagNameMap {
    "nova-report-viewer": NovaReportViewerElement;
  }
  interface HTMLElementEventMap {
    "nr-ready": CustomEvent<NovaReportEventMap["nr-ready"]>;
    "nr-render": CustomEvent<NovaReportEventMap["nr-render"]>;
    "nr-error": CustomEvent<NovaReportEventMap["nr-error"]>;
    "nr-parameters-change": CustomEvent<NovaReportEventMap["nr-parameters-change"]>;
    "nr-export": CustomEvent<NovaReportEventMap["nr-export"]>;
    "nr-page-change": CustomEvent<NovaReportEventMap["nr-page-change"]>;
  }
}
