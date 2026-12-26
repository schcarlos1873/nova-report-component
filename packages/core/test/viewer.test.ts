import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NovaReportViewerElement, canAutoRun, defineNovaReportViewer, printCss, requestParams } from "../src";
import { DEFS, fakeServer, flush } from "./fakeServer";

defineNovaReportViewer();

let server: ReturnType<typeof fakeServer>;
let realFetch: typeof fetch;

beforeEach(() => {
  server = fakeServer();
  realFetch = globalThis.fetch;
  globalThis.fetch = server.fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  document.body.replaceChildren();
});

function mount(attrs: Record<string, string>, setup?: (el: NovaReportViewerElement) => void) {
  const el = document.createElement("nova-report-viewer");
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  setup?.(el);
  document.body.append(el);
  return el;
}

describe("regras de parâmetros", () => {
  it("só executa sozinho quando os obrigatórios têm valor ou padrão", () => {
    expect(canAutoRun(DEFS, {})).toBe(false);
    expect(canAutoRun(DEFS, { empresa: 1, regiao: "S" })).toBe(true);
    expect(requestParams({ a: 1, b: undefined, c: null })).toEqual({ a: 1, c: null });
  });
  it("imprime no tamanho real da página", () => {
    expect(printCss(279.4, 215.9)).toContain("@page { size: 279.4mm 215.9mm; margin: 0; }");
  });
});

describe("<nova-report-viewer>", () => {
  it("aceita propriedades definidas antes de o elemento entrar no DOM", async () => {
    const el = document.createElement("nova-report-viewer");
    el.setAttribute("server-url", "http://srv");
    el.setAttribute("report-id", "r1");
    el.fixedParameters = { empresa: 1, regiao: "S" };
    document.body.append(el);
    await flush(30);
    expect(server.calls.find((c) => c.path.endsWith("/preview"))!.body.parameters.empresa).toBe(1);
  });

  it("é registrado uma vez só", () => {
    expect(defineNovaReportViewer()).toBe(customElements.get("nova-report-viewer"));
  });

  it("carrega parâmetros, aplica fixos e iniciais, renderiza sozinho e emite eventos", async () => {
    const events: string[] = [];
    const el = mount({ "server-url": "http://srv", report: "Vendas", locale: "en-US" }, (e) => {
      e.fixedParameters = { empresa: 7 };
      e.parameters = { regiao: "N" };
      for (const t of ["nr-ready", "nr-render", "nr-error"]) e.addEventListener(t, () => events.push(t));
    });
    await flush(30);
    expect(events).toEqual(["nr-ready", "nr-render"]);
    const preview = server.calls.find((c) => c.path === "/reports/r1/preview")!;
    expect(preview.body.parameters).toEqual({ empresa: 7, regiao: "N", cidade: null });
    const root = el.shadowRoot!;
    // empresa (fixo) não aparece na barra
    expect(root.querySelector('input[name="empresa"]')).toBeNull();
    expect(root.querySelector('input[name="inicio"]')).not.toBeNull();
    const imgs = root.querySelectorAll<HTMLImageElement>(".page img");
    expect(imgs.length).toBe(2);
    expect(imgs[0]!.src.startsWith("blob:")).toBe(true);
    expect(root.querySelector(".page")!.innerHTML).not.toContain("<svg");
    expect(root.querySelector('[aria-label="Print"]')).not.toBeNull();
    expect(el.pageCount).toBe(2);
  });

  it("espera o usuário quando falta obrigatório e respeita toolbar/exports", async () => {
    const el = mount({ "server-url": "http://srv", "report-id": "r1", locale: "pt-BR", toolbar: "nav,export", exports: "pdf,csv" });
    await flush(30);
    expect(server.calls.some((c) => c.path.endsWith("/preview"))).toBe(false);
    const root = el.shadowRoot!;
    expect(root.querySelector(".hint")!.textContent).toBe("Preencha os parâmetros e clique em Aplicar.");
    expect(root.querySelectorAll("button.tool-icon").length).toBe(2);
    expect(root.querySelector(".zoom-label")).toBeNull();
  });

  it("cascata: mudar o pai limpa o filho e recarrega a lista", async () => {
    const el = mount({ "server-url": "http://srv", "report-id": "r1" }, (e) => (e.fixedParameters = { empresa: 1 }));
    await flush(30);
    const before = server.calls.filter((c) => c.path.endsWith("/cidade/values")).length;
    const root = el.shadowRoot!;
    const btn = root.querySelectorAll<HTMLButtonElement>(".picker-btn")[0]!;
    btn.click();
    const sul = Array.from(root.querySelectorAll<HTMLLIElement>(".picker-pop li")).find((li) => li.textContent === "Sul")!;
    sul.click();
    await flush(10);
    const cidadeCalls = server.calls.filter((c) => c.path.endsWith("/cidade/values"));
    expect(cidadeCalls.length).toBe(before + 1);
    expect(cidadeCalls.at(-1)!.body.parameters.regiao).toBe("S");
    expect(el.currentParameters.regiao).toBe("S");
  });

  it("exportação cancelável entrega o arquivo ao hospedeiro sem baixar", async () => {
    const el = mount({ "server-url": "http://srv", "report-id": "r1" }, (e) => (e.fixedParameters = { empresa: 1 }));
    await flush(30);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
    let name = "";
    el.addEventListener("nr-export", (e) => {
      e.preventDefault();
      name = e.detail.fileName;
    });
    const file = await el.export("pdf");
    expect(file?.fileName).toBe("Vendas Jan.pdf");
    expect(name).toBe("Vendas Jan.pdf");
    expect(click).not.toHaveBeenCalled();
    click.mockRestore();
  });

  it("libera as URLs das páginas ao sair da página", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const el = mount({ "server-url": "http://srv", "report-id": "r1" }, (e) => (e.fixedParameters = { empresa: 1, regiao: "S" }));
    await flush(30);
    el.remove();
    expect(revoke).toHaveBeenCalledTimes(2);
    revoke.mockRestore();
  });

  it("mostra o erro do servidor e emite nr-error", async () => {
    let phase = "";
    const el = mount({ "server-url": "http://srv", "report-id": "inexistente" }, (e) =>
      e.addEventListener("nr-error", (ev) => (phase = ev.detail.phase)),
    );
    await flush(30);
    expect(phase).toBe("load");
    expect(el.shadowRoot!.querySelector(".error")!.textContent).toBe("não encontrado");
  });
});
