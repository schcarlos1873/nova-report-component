/** Erro da API (envelope `{ error, message, issues? }`), de rede ou de configuração do componente. */
export class NovaReportError extends Error {
  /** HTTP status; 0 = rede/CORS; -1 = configuração do componente. */
  readonly status: number;
  /** Código do servidor (`unauthorized`, `busy`, `render_failed`, ...) ou `network`, `config`, `http_<n>`. */
  readonly code: string;
  readonly issues: { path?: string; message: string }[];

  constructor(status: number, code: string, message: string, issues: { path?: string; message: string }[] = []) {
    super(message);
    this.name = "NovaReportError";
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

export const isAbortError = (e: unknown): boolean => (e as { name?: string } | null)?.name === "AbortError";
