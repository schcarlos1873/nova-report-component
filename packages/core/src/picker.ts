// Seletor de valores (lista simples ou múltipla) com busca e estados da cascata. Porte em DOM puro do
// ParamPicker do portal (nova-report-server/web/src/features/viewer/ParamPicker.tsx).
import { h } from "./dom";
import type { Translate } from "./i18n";
import type { ParameterDef, ParameterOption } from "./types";

export interface ListState {
  status: "loading" | "ready" | "waiting" | "error";
  options: ParameterOption[];
  truncated?: boolean;
  waitingFor?: string[];
  error?: string;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export class Picker {
  readonly root: HTMLDivElement;
  private readonly btn: HTMLButtonElement;
  private readonly summary: HTMLSpanElement;
  private readonly err: HTMLSpanElement;
  private pop: HTMLDivElement | null = null;
  private filter = "";
  private list: ListState | undefined;
  private value: unknown;
  private readonly offDoc: (e: Event) => void;
  private readonly offKey: (e: KeyboardEvent) => void;

  constructor(
    private readonly p: ParameterDef,
    private readonly t: Translate,
    private readonly onChange: (v: unknown) => void,
  ) {
    this.summary = h("span", { className: "picker-summary" });
    this.btn = h("button", { type: "button", className: "picker-btn", "aria-haspopup": "listbox", "aria-expanded": "false" }, this.summary, h("span", { "aria-hidden": "true" }, "▾"));
    this.err = h("span", { className: "picker-error", hidden: true });
    this.root = h("div", { className: "picker" }, this.btn, this.err);
    this.btn.addEventListener("click", () => (this.pop ? this.close() : this.open()));
    this.offDoc = (e) => {
      if (this.pop && !e.composedPath().includes(this.root)) this.close();
    };
    this.offKey = (e) => {
      if (e.key === "Escape" && this.pop) {
        this.close();
        this.btn.focus();
      }
    };
    this.update(undefined, undefined);
  }

  private selected(): unknown[] {
    const v = this.value;
    if (this.p.multiValue) return Array.isArray(v) ? v : [];
    return v === null || v === undefined ? [] : [v];
  }

  update(list: ListState | undefined, value: unknown) {
    this.list = list;
    this.value = value;
    const t = this.t;
    const sel = this.selected();
    const options = list?.options ?? [];
    let s: string;
    if (!list || list.status === "loading") s = t("pp.loading");
    else if (list.status === "waiting") s = t("pp.selectFirst", { names: list.waitingFor?.join(", ") ?? "" });
    else if (list.status === "error") s = t("pp.loadError");
    else if (!sel.length) s = this.p.multiValue ? t("pp.noneSelected") : t("pp.select");
    else if (sel.length === 1) s = options.find((o) => same(o.value, sel[0]))?.label ?? String(sel[0]);
    else if (sel.length === options.length) s = t("pp.all", { n: sel.length });
    else s = t("pp.nSelected", { n: sel.length });
    this.summary.textContent = s;
    this.btn.title = list?.error ?? s;
    this.btn.disabled = !list || list.status === "loading" || list.status === "waiting";
    this.btn.classList.toggle("error", list?.status === "error");
    this.err.hidden = list?.status !== "error";
    this.err.textContent = list?.status === "error" ? `⚠ ${list.error ?? ""}` : "";
    this.err.title = list?.error ?? "";
    if (this.btn.disabled) this.close();
    else if (this.pop) this.renderPop();
  }

  private pick(v: unknown) {
    if (!this.p.multiValue) {
      this.onChange(v);
      this.close();
      this.btn.focus();
      return;
    }
    const sel = this.selected();
    this.onChange(sel.some((s) => same(s, v)) ? sel.filter((s) => !same(s, v)) : [...sel, v]);
  }

  private open() {
    this.pop = h("div", { className: "picker-pop" });
    this.root.append(this.pop);
    this.btn.setAttribute("aria-expanded", "true");
    document.addEventListener("mousedown", this.offDoc, true);
    document.addEventListener("keydown", this.offKey, true);
    this.renderPop(true);
  }

  close() {
    if (!this.pop) return;
    this.pop.remove();
    this.pop = null;
    this.filter = "";
    this.btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("mousedown", this.offDoc, true);
    document.removeEventListener("keydown", this.offKey, true);
  }

  private renderPop(focus = false) {
    const pop = this.pop;
    if (!pop) return;
    const t = this.t;
    const options = this.list?.options ?? [];
    const sel = this.selected();
    const isSel = (v: unknown) => sel.some((s) => same(s, v));
    const q = this.filter.trim().toLowerCase();
    const visible = q ? options.filter((o) => o.label.toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q)) : options;
    const keepSearch = pop.querySelector<HTMLInputElement>("input.picker-search");
    const caret = keepSearch?.selectionStart ?? null;
    pop.replaceChildren();

    if (options.length > 8) {
      const search = h("input", { className: "picker-search", placeholder: t("pp.search"), "aria-label": t("pp.search") });
      search.value = this.filter;
      search.addEventListener("input", () => {
        this.filter = search.value;
        this.renderPop();
      });
      pop.append(search);
      if (focus || keepSearch) {
        search.focus();
        if (caret !== null) search.setSelectionRange(caret, caret);
      }
    }
    if (this.p.multiValue) {
      const all = h("button", { type: "button", className: "link" }, q ? t("pp.selectFiltered") : t("pp.selectAll"));
      all.addEventListener("click", () => {
        const merged = new Map<string, unknown>();
        for (const v of [...sel, ...visible.map((o) => o.value)]) merged.set(JSON.stringify(v), v);
        this.onChange([...merged.values()]);
      });
      const clear = h("button", { type: "button", className: "link" }, t("pp.clear"));
      clear.addEventListener("click", () => this.onChange([]));
      pop.append(h("div", { className: "picker-actions" }, all, clear));
    }
    const ul = h("ul", { role: "listbox", "aria-multiselectable": this.p.multiValue ? "true" : "false", "aria-label": this.p.label || this.p.name });
    const item = (label: string, v: unknown, muted = false) => {
      const li = h("li", { role: "option", tabindex: 0, "aria-selected": String(v === null ? !sel.length : isSel(v)) });
      if (this.p.multiValue) {
        const cb = h("input", { type: "checkbox", tabindex: -1, "aria-hidden": "true" });
        cb.checked = isSel(v);
        cb.readOnly = true;
        li.append(cb);
      }
      li.append(h("span", muted ? { className: "muted" } : {}, label));
      li.addEventListener("click", () => this.pick(v));
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.pick(v);
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          ((e.key === "ArrowDown" ? li.nextElementSibling : li.previousElementSibling) as HTMLElement | null)?.focus();
        }
      });
      return li;
    };
    if (!this.p.required && !this.p.multiValue) ul.append(item(t("pp.none"), null, true));
    for (const o of visible) ul.append(item(o.label, o.value));
    if (!visible.length) ul.append(h("li", { className: "muted" }, t("pp.noValues")));
    pop.append(ul);
    if (this.list?.truncated) pop.append(h("p", { className: "muted small picker-note" }, t("pp.truncated", { n: options.length })));
    if (focus && options.length <= 8) (ul.querySelector("li[role=option]") as HTMLElement | null)?.focus();
  }

  destroy() {
    this.close();
  }
}
