import { InjectionToken, makeEnvironmentProviders, type EnvironmentProviders } from "@angular/core";
import type { TokenProvider } from "@nova-report/core";

/** Padrões globais dos visualizadores (inputs do componente têm prioridade). */
export interface NovaReportConfig {
  serverUrl?: string;
  getToken?: TokenProvider;
  locale?: string;
  theme?: "light" | "dark" | "auto";
}

export const NOVA_REPORT_CONFIG = new InjectionToken<NovaReportConfig>("NOVA_REPORT_CONFIG");

/**
 * Configuração global, ex.: `bootstrapApplication(App, { providers: [provideNovaReport({ serverUrl, getToken })] })`.
 * Para um `getToken` que use serviços (HttpClient, AuthService), passe uma fábrica: `provideNovaReport(() => ({...}))`,
 * executada no contexto de injeção.
 */
export function provideNovaReport(config: NovaReportConfig | (() => NovaReportConfig)): EnvironmentProviders {
  return makeEnvironmentProviders([
    typeof config === "function" ? { provide: NOVA_REPORT_CONFIG, useFactory: config } : { provide: NOVA_REPORT_CONFIG, useValue: config },
  ]);
}
