// Wrapper React do <nova-report-viewer> (React 18 e 19). Atributos simples vão como atributos; funções e
// objetos (getToken, parameters, fixedParameters, messages) como propriedades; eventos `nr-*` viram callbacks.
import {
  createElement,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type CSSProperties,
} from "react";
import {
  defineNovaReportViewer,
  type ExportFormat,
  type ExportedFile,
  type Messages,
  type NovaReportEventMap,
  type NovaReportViewerElement,
  type ParameterValuesMap,
  type TokenProvider,
  type ToolbarGroup,
} from "@nova-report/core";

// registra o elemento no carregamento (no SSR `customElements` não existe e nada acontece)
defineNovaReportViewer();

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface NovaReportViewerProps {
  serverUrl: string;
  /** Id do relatório; ou use `report` (nome) + `folder`. */
  reportId?: string;
  report?: string;
  folder?: string;
  getToken?: TokenProvider;
  /** Valores iniciais (o usuário pode alterar). */
  parameters?: ParameterValuesMap;
  /** Sempre enviados e ocultos na barra. */
  fixedParameters?: ParameterValuesMap;
  locale?: string;
  theme?: "light" | "dark" | "auto";
  /** Grupos da barra; `"none"` esconde a barra. Padrão: todos. */
  toolbar?: ToolbarGroup[] | "none";
  exports?: ExportFormat[];
  hideParameters?: boolean;
  /** `false`: só renderiza ao clicar em Aplicar ou chamar `refresh()`. */
  autoRun?: boolean;
  messages?: Partial<Messages>;
  className?: string;
  style?: CSSProperties;
  onReady?: (d: NovaReportEventMap["nr-ready"]) => void;
  onRender?: (d: NovaReportEventMap["nr-render"]) => void;
  onError?: (d: NovaReportEventMap["nr-error"]) => void;
  onParametersChange?: (d: NovaReportEventMap["nr-parameters-change"]) => void;
  /** Chame `preventDefault()` no evento para não baixar automaticamente. */
  onExport?: (d: ExportedFile, event: CustomEvent<ExportedFile>) => void;
  onPageChange?: (d: NovaReportEventMap["nr-page-change"]) => void;
}

export interface NovaReportViewerHandle {
  refresh(): Promise<void>;
  print(): Promise<void>;
  export(format: ExportFormat): Promise<ExportedFile | undefined>;
  goToPage(n: number): void;
  setZoom(z: number | "fit"): void;
  reload(): void;
  readonly element: NovaReportViewerElement | null;
}

const EVENTS = {
  "nr-ready": "onReady",
  "nr-render": "onRender",
  "nr-error": "onError",
  "nr-parameters-change": "onParametersChange",
  "nr-export": "onExport",
  "nr-page-change": "onPageChange",
} as const;

export const NovaReportViewer = forwardRef<NovaReportViewerHandle, NovaReportViewerProps>(function NovaReportViewer(props, ref) {
  const el = useRef<NovaReportViewerElement | null>(null);
  const latest = useRef(props);
  latest.current = props;

  useImperativeHandle(
    ref,
    () => ({
      refresh: () => el.current?.refresh() ?? Promise.resolve(),
      print: () => el.current?.print() ?? Promise.resolve(),
      export: (f) => el.current?.export(f) ?? Promise.resolve(undefined),
      goToPage: (n) => el.current?.goToPage(n),
      setZoom: (z) => el.current?.setZoom(z),
      reload: () => el.current?.reload(),
      get element() {
        return el.current;
      },
    }),
    [],
  );

  // propriedades (o elemento ignora objetos iguais por conteúdo, então objetos literais não recarregam)
  useIsoLayoutEffect(() => {
    const e = el.current;
    if (!e) return;
    e.getToken = props.getToken;
    e.parameters = props.parameters ?? {};
    e.fixedParameters = props.fixedParameters ?? {};
    e.messages = props.messages;
  }, [props.getToken, props.parameters, props.fixedParameters, props.messages]);

  // eventos → callbacks mais recentes (sem re-registrar a cada render)
  useEffect(() => {
    const e = el.current;
    if (!e) return;
    const handlers = Object.entries(EVENTS).map(([type, prop]) => {
      const fn = (ev: Event) => {
        const cb = latest.current[prop] as ((d: unknown, ev: Event) => void) | undefined;
        cb?.((ev as CustomEvent).detail, ev);
      };
      e.addEventListener(type, fn);
      return [type, fn] as const;
    });
    return () => handlers.forEach(([type, fn]) => e.removeEventListener(type, fn));
  }, []);

  const toolbar = props.toolbar === "none" ? "none" : props.toolbar?.join(",");
  return createElement("nova-report-viewer", {
    ref: el,
    "server-url": props.serverUrl,
    "report-id": props.reportId,
    report: props.report,
    folder: props.folder,
    locale: props.locale,
    theme: props.theme,
    toolbar,
    exports: props.exports?.join(","),
    "hide-parameters": props.hideParameters ? "" : undefined,
    "auto-run": props.autoRun === false ? "false" : undefined,
    class: props.className,
    style: props.style,
  });
});
