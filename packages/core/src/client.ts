// Cliente HTTP da API v1 do nova-report-server. Sem dependências; usa `fetch`.
import { NovaReportError } from "./errors";
import type {
  ExportFormat,
  ExportedFile,
  ParameterDef,
  ParameterValues,
  ParameterValuesMap,
  PreviewResult,
  ReportSummary,
  TokenProvider,
} from "./types";

export interface ClientOptions {
  /** Ex.: `https://relatorios.empresa.com` (com ou sem `/api/v1`). */
  serverUrl: string;
  getToken?: TokenProvider;
  /** `fetch` alternativo (testes, interceptadores). */
  fetch?: typeof fetch;
}

interface Req {
  method?: "GET" | "POST";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
}

/** Normaliza a URL do servidor para a base da API (`.../api/v1`). */
export function apiBase(serverUrl: string): string {
  const s = serverUrl.trim().replace(/\/+$/, "").replace(/\/api\/v1$/, "");
  if (!/^https?:\/\/[^/]+/i.test(s)) {
    throw new NovaReportError(-1, "config", `server-url inválido: "${serverUrl}" (use http(s)://host[:porta])`);
  }
  return `${s}/api/v1`;
}

/** Nome do arquivo em `Content-Disposition` (`filename*` UTF-8 tem prioridade); sem separadores de caminho. */
export function fileNameFrom(header: string | null, fallback: string): string {
  if (!header) return fallback;
  let name: string | undefined;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (star?.[1]) {
    try {
      name = decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* codificação inválida: tenta o filename simples */
    }
  }
  if (!name) name = /filename\s*=\s*"?([^";]+)"?/.exec(header)?.[1];
  const safe = (name ?? "").replace(/[/\\\u0000-\u001f]/g, "_").replace(/^\.+/, "").trim();
  return safe || fallback;
}

async function toError(res: Response): Promise<NovaReportError> {
  const text = await res.text().catch(() => "");
  try {
    const b = JSON.parse(text) as { error?: string; message?: string; issues?: { path?: string; message: string }[] };
    if (b && typeof b.error === "string") {
      return new NovaReportError(res.status, b.error, b.message || `HTTP ${res.status}`, b.issues ?? []);
    }
  } catch {
    /* corpo fora do envelope (proxy, rejeição do framework) */
  }
  return new NovaReportError(res.status, `http_${res.status}`, `HTTP ${res.status}${res.statusText ? " " + res.statusText : ""}`);
}

/**
 * Separa `"/Pasta/Sub/Nome"` em pasta e nome; `"Nome"` usa `folder`. Pasta informada nos dois lugares precisa bater.
 * Barra só no meio (`"Vendas 1/2"`) faz parte do nome.
 */
export function splitReportPath(report: string, folder?: string | null): { name: string; folder?: string } {
  const norm = (f: string) => "/" + f.trim().replace(/^\/+|\/+$/g, "");
  const r = report.trim();
  let name = r;
  let fromPath: string | undefined;
  if (r.startsWith("/") && r.lastIndexOf("/") >= 0) {
    const i = r.lastIndexOf("/");
    name = r.slice(i + 1).trim();
    fromPath = i === 0 ? "/" : norm(r.slice(0, i));
  }
  const given = folder?.trim() ? norm(folder) : undefined;
  if (fromPath && given && fromPath.toLowerCase() !== given.toLowerCase()) {
    throw new NovaReportError(-1, "config", `report indica a pasta ${fromPath}, mas folder indica ${given}`);
  }
  if (!name) throw new NovaReportError(-1, "config", "informe o nome do relatório");
  return { name, folder: fromPath ?? given };
}

export class NovaReportClient {
  readonly base: string;
  private readonly getToken?: TokenProvider;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: ClientOptions) {
    this.base = apiBase(opts.serverUrl);
    this.getToken = opts.getToken;
    this.fetchImpl = opts.fetch ?? ((...a) => globalThis.fetch(...a));
  }

  /** Envia com o token; em 401 pede um token novo (`forceRefresh`) e repete uma única vez. */
  private async send(path: string, req: Req): Promise<Response> {
    const url = new URL(this.base + path);
    for (const [k, v] of Object.entries(req.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
    const attempt = async (forceRefresh: boolean) => {
      const headers: Record<string, string> = { accept: "application/json" };
      const token = this.getToken ? await this.getToken({ forceRefresh }) : null;
      if (token) headers.authorization = `Bearer ${token}`;
      if (req.body !== undefined) headers["content-type"] = "application/json";
      try {
        return await this.fetchImpl(url.toString(), {
          method: req.method ?? "GET",
          headers,
          body: req.body === undefined ? undefined : JSON.stringify(req.body),
          signal: req.signal,
          credentials: "omit",
          mode: "cors",
        });
      } catch (e) {
        if ((e as Error)?.name === "AbortError") throw e;
        throw new NovaReportError(
          0,
          "network",
          `não foi possível acessar ${this.base} (servidor fora do ar ou origem não liberada em NOVA_CORS_ORIGINS)`,
        );
      }
    };
    let res = await attempt(false);
    if (res.status === 401 && this.getToken) res = await attempt(true);
    if (!res.ok) throw await toError(res);
    return res;
  }

  private async json<T>(path: string, req: Req = {}): Promise<T> {
    return (await (await this.send(path, req)).json()) as T;
  }

  /** Relatórios cujo nome contém `q` (todas as pastas). */
  search(q: string, signal?: AbortSignal): Promise<ReportSummary[]> {
    return this.json("/reports", { query: { q, recursive: true, limit: 500 }, signal });
  }

  /**
   * Relatório pelo nome exato (sem diferenciar maiúsculas). Aceita `"Nome"` (+ `folder` opcional) ou
   * `"/Pasta/Nome"`.
   */
  async findReport(report: string, folder?: string, signal?: AbortSignal): Promise<ReportSummary> {
    const { name, folder: f } = splitReportPath(report, folder);
    const wanted = name.toLowerCase();
    const hits = (await this.search(name, signal)).filter(
      (r) => r.name.trim().toLowerCase() === wanted && (!f || r.folder.toLowerCase() === f.toLowerCase()),
    );
    if (hits.length === 1) return hits[0]!;
    if (!hits.length) throw new NovaReportError(404, "not_found", `relatório "${name}" não encontrado${f ? ` na pasta ${f}` : ""}`);
    throw new NovaReportError(
      409,
      "ambiguous",
      `há ${hits.length} relatórios "${name}" (pastas: ${hits.map((h) => h.folder).join(", ")}); informe a pasta`,
    );
  }

  parameters(reportId: string, signal?: AbortSignal): Promise<ParameterDef[]> {
    return this.json(`/reports/${encodeURIComponent(reportId)}/parameters`, { signal });
  }

  preview(reportId: string, parameters: ParameterValuesMap, signal?: AbortSignal): Promise<PreviewResult> {
    return this.json(`/reports/${encodeURIComponent(reportId)}/preview`, { method: "POST", body: { parameters }, signal });
  }

  parameterValues(reportId: string, name: string, parameters: ParameterValuesMap, signal?: AbortSignal): Promise<ParameterValues> {
    return this.json(`/reports/${encodeURIComponent(reportId)}/parameters/${encodeURIComponent(name)}/values`, {
      method: "POST",
      body: { parameters },
      signal,
    });
  }

  async render(reportId: string, format: ExportFormat, parameters: ParameterValuesMap, signal?: AbortSignal): Promise<ExportedFile> {
    const res = await this.send(`/reports/${encodeURIComponent(reportId)}/render`, {
      method: "POST",
      body: { format, parameters },
      signal,
    });
    const ext = format === "typst" ? "typ" : format;
    return {
      format,
      blob: await res.blob(),
      fileName: fileNameFrom(res.headers.get("content-disposition"), `relatorio.${ext}`),
      executionId: res.headers.get("x-execution-id"),
    };
  }
}
