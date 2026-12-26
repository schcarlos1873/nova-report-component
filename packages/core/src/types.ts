// Tipos públicos: espelham as respostas do nova-report-server (`/api/v1`).

export type ParamType = "string" | "int" | "float" | "bool" | "date" | "datetime";

/** Parâmetro declarado no `.nrep` (`GET /reports/{id}/parameters`). */
export interface ParameterDef {
  name: string;
  type: ParamType;
  label: string;
  required: boolean;
  defaultValue?: unknown;
  multiValue?: boolean;
  dependsOn?: string[];
  availableValues?: { query: string; valueField: string; labelField?: string };
}

export interface ParameterOption {
  value: unknown;
  label: string;
}

/** `POST /reports/{id}/parameters/{name}/values`. */
export interface ParameterValues {
  values: ParameterOption[];
  truncated: boolean;
  /** Rótulos dos pais (`dependsOn`) ainda sem valor; `values` vem vazio. */
  waitingFor: string[];
}

export interface RenderStats {
  dataMs: number;
  layoutMs: number;
  compileMs: number;
  totalMs: number;
  [k: string]: unknown;
}

/** `POST /reports/{id}/preview`: páginas em SVG. */
export interface PreviewResult {
  pageCount: number;
  pagesSvg: string[];
  pageWidthMm: number;
  pageHeightMm: number;
  renderTimeMs: number;
  stats: RenderStats;
  warnings: string[];
  executionId?: string | null;
}

export interface ReportSummary {
  id: string;
  name: string;
  folder: string;
  description?: string;
}

export type ExportFormat = "pdf" | "xlsx" | "csv" | "typst";

export type ParameterValuesMap = Record<string, unknown>;

/** Arquivo exportado (`POST /reports/{id}/render`). */
export interface ExportedFile {
  format: ExportFormat;
  blob: Blob;
  fileName: string;
  executionId: string | null;
}

export interface TokenContext {
  /** `true` depois de um 401: o token anterior foi recusado; obtenha um novo. */
  forceRefresh: boolean;
}

/**
 * Fornece o token (`Authorization: Bearer`). O hospedeiro decide a origem: login do usuário, backend próprio etc.
 * Devolver `null` envia a requisição sem token. Nunca coloque um token de API `nrt_` no navegador.
 */
export type TokenProvider = (ctx: TokenContext) => string | null | undefined | Promise<string | null | undefined>;
