import { describe, expect, it, vi } from "vitest";
import { NovaReportClient, NovaReportError, apiBase, fileNameFrom, splitReportPath } from "../src";
import { fakeServer } from "./fakeServer";

describe("cliente", () => {
  it("normaliza a URL do servidor", () => {
    expect(apiBase("http://h:8080")).toBe("http://h:8080/api/v1");
    expect(apiBase("https://h/api/v1/")).toBe("https://h/api/v1");
    expect(() => apiBase("h:8080")).toThrow(NovaReportError);
  });

  it("envia o token e pede um novo após 401 (uma vez)", async () => {
    const s = fakeServer({ token: "novo" });
    const getToken = vi.fn(async ({ forceRefresh }: { forceRefresh: boolean }) => (forceRefresh ? "novo" : "velho"));
    const c = new NovaReportClient({ serverUrl: "http://srv", getToken, fetch: s.fetch });
    expect((await c.parameters("r1")).length).toBe(4);
    expect(s.calls.map((x) => x.auth)).toEqual(["Bearer velho", "Bearer novo"]);
    expect(getToken).toHaveBeenCalledTimes(2);
  });

  it("converte o envelope de erro e a falha de rede", async () => {
    const s = fakeServer({ token: "x" });
    const c = new NovaReportClient({ serverUrl: "http://srv", getToken: () => "errado", fetch: s.fetch });
    await expect(c.parameters("r1")).rejects.toMatchObject({ status: 401, code: "unauthorized", message: "não autenticado" });
    const down = new NovaReportClient({ serverUrl: "http://srv", fetch: () => Promise.reject(new TypeError("Failed to fetch")) });
    await expect(down.parameters("r1")).rejects.toMatchObject({ status: 0, code: "network" });
  });

  it("acha o relatório pelo nome exato e exporta com o nome do servidor", async () => {
    const s = fakeServer();
    const c = new NovaReportClient({ serverUrl: "http://srv", fetch: s.fetch });
    expect((await c.findReport("vendas")).id).toBe("r1");
    await expect(c.findReport("Vendas", "/Outra")).rejects.toMatchObject({ status: 404 });
    const f = await c.render("r1", "pdf", { empresa: 1 });
    expect(f.fileName).toBe("Vendas Jan.pdf");
    expect(f.executionId).toBe("e2");
    expect(s.calls.at(-1)!.body).toEqual({ format: "pdf", parameters: { empresa: 1 } });
  });

  it("aceita /Pasta/Nome no nome do relatório", async () => {
    expect(splitReportPath("/Vendas/vendas_zebrado")).toEqual({ name: "vendas_zebrado", folder: "/Vendas" });
    expect(splitReportPath("/A/B/Rel", "a/b/")).toEqual({ name: "Rel", folder: "/A/B" });
    expect(splitReportPath("Rel", "Vendas")).toEqual({ name: "Rel", folder: "/Vendas" });
    expect(splitReportPath("/Rel")).toEqual({ name: "Rel", folder: "/" });
    expect(splitReportPath("Vendas 1/2")).toEqual({ name: "Vendas 1/2", folder: undefined });
    expect(() => splitReportPath("/A/Rel", "/B")).toThrow(NovaReportError);
    expect(() => splitReportPath("/A/")).toThrow(NovaReportError);
    const s = fakeServer();
    const c = new NovaReportClient({ serverUrl: "http://srv", fetch: s.fetch });
    expect((await c.findReport("/Comercial/vendas")).id).toBe("r1");
    expect(s.calls.at(-1)!.query.get("q")).toBe("vendas");
  });

  it("propaga o cancelamento (AbortSignal)", async () => {
    const ctrl = new AbortController();
    const c = new NovaReportClient({
      serverUrl: "http://srv",
      fetch: (_u, init) => new Promise((_r, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("x", "AbortError")))),
    });
    const p = c.parameters("r1", ctrl.signal);
    ctrl.abort();
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
  });

  it("protege o nome do arquivo", () => {
    expect(fileNameFrom(`attachment; filename="../../x.pdf"`, "f")).toBe("_.._x.pdf");
    expect(fileNameFrom(null, "relatorio.pdf")).toBe("relatorio.pdf");
  });
});
