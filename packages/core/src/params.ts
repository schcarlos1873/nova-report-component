// Regras dos parâmetros iguais às do portal (nova-report-server/web/src/features/viewer/ReportViewer.tsx).
import type { ParameterDef, ParameterValuesMap } from "./types";

export const hasDefault = (p: ParameterDef): boolean => p.defaultValue !== undefined && p.defaultValue !== null;

/** Valor preenchido? (lista vazia, nulo ou texto vazio = não). */
export function isFilled(v: unknown): boolean {
  if (v === undefined || v === null || v === "") return false;
  return !Array.isArray(v) || v.length > 0;
}

/** Pode renderizar sem clique em Aplicar: todo obrigatório tem valor ou padrão. */
export function canAutoRun(defs: ParameterDef[], values: ParameterValuesMap): boolean {
  return defs.every((p) => !p.required || isFilled(values[p.name]) || hasDefault(p));
}

/** Corpo `parameters`: omite os não informados (o servidor aplica o `defaultValue` do `.nrep`). */
export function requestParams(values: ParameterValuesMap): ParameterValuesMap {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
}
