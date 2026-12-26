// Servidor falso (fetch) para os testes: registra as chamadas e responde como o nova-report-server.
import type { ParameterDef } from "../src/types";

export interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: any;
  auth: string | null;
}

export const DEFS: ParameterDef[] = [
  { name: "empresa", type: "int", label: "Empresa", required: true },
  { name: "regiao", type: "string", label: "Região", required: true, availableValues: { query: "q", valueField: "id" } },
  { name: "cidade", type: "string", label: "Cidade", required: false, dependsOn: ["regiao"], availableValues: { query: "q2", valueField: "id" } },
  { name: "inicio", type: "date", label: "Início", required: false, defaultValue: "2026-01-01" },
];

export function fakeServer(opts: { token?: string; defs?: ParameterDef[]; pages?: number } = {}) {
  const calls: Call[] = [];
  const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: Call = {
      method: init?.method ?? "GET",
      path: url.pathname.replace(/^\/api\/v1/, ""),
      query: url.searchParams,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      auth: headers.authorization ?? null,
    };
    calls.push(call);
    if (opts.token && call.auth !== `Bearer ${opts.token}`) return json(401, { error: "unauthorized", message: "não autenticado" });
    const p = call.path;
    if (p === "/reports") return json(200, [{ id: "r1", name: "Vendas", folder: "/Comercial" }, { id: "r2", name: "Vendas por Mês", folder: "/Comercial" }]);
    if (p === "/reports/r1/parameters") return json(200, opts.defs ?? DEFS);
    if (p === "/reports/r1/parameters/regiao/values")
      return json(200, { values: [{ value: "S", label: "Sul" }, { value: "N", label: "Norte" }], truncated: false, waitingFor: [] });
    if (p === "/reports/r1/parameters/cidade/values") {
      const r = call.body.parameters.regiao;
      return json(200, r ? { values: [{ value: `${r}1`, label: `Cidade ${r}1` }], truncated: false, waitingFor: [] } : { values: [], truncated: false, waitingFor: ["Região"] });
    }
    if (p === "/reports/r1/preview") {
      const n = opts.pages ?? 2;
      return json(200, {
        pageCount: n,
        pagesSvg: Array.from({ length: n }, (_, i) => `<svg xmlns="http://www.w3.org/2000/svg"><text>p${i + 1}</text></svg>`),
        pageWidthMm: 210, pageHeightMm: 297, renderTimeMs: 12,
        stats: { dataMs: 1, layoutMs: 2, compileMs: 3, totalMs: 6 }, warnings: ["aviso 1"], executionId: "e1",
      });
    }
    if (p === "/reports/r1/render")
      return new Response(new Blob(["%PDF-1.7"]), {
        status: 200,
        headers: { "content-disposition": `attachment; filename="Vendas.pdf"; filename*=UTF-8''Vendas%20Jan.pdf`, "x-execution-id": "e2" },
      });
    return json(404, { error: "not_found", message: "não encontrado" });
  };
  return { calls, fetch: fetch as typeof globalThis.fetch };
}

export const flush = async (n = 10) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};
