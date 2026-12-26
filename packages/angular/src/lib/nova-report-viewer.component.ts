// Wrapper Angular (17+, standalone) do <nova-report-viewer>. O elemento é criado fora da zona do Angular (a
// rolagem e o zoom não disparam detecção de mudanças); os eventos voltam para a zona ao serem emitidos.
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  Output,
  PLATFORM_ID,
  inject,
  type AfterViewInit,
  type OnChanges,
  type OnDestroy,
} from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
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
import { NOVA_REPORT_CONFIG } from "./config";

@Component({
  selector: "nova-report-viewer-ng",
  standalone: true,
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [":host { display: block; } :host ::ng-deep nova-report-viewer { height: var(--nr-height, 600px); }"],
})
export class NovaReportViewerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() serverUrl?: string;
  @Input() reportId?: string;
  @Input() report?: string;
  @Input() folder?: string;
  @Input() getToken?: TokenProvider;
  /** Valores iniciais (o usuário pode alterar). */
  @Input() parameters?: ParameterValuesMap;
  /** Sempre enviados e ocultos na barra. */
  @Input() fixedParameters?: ParameterValuesMap;
  @Input() locale?: string;
  @Input() theme?: "light" | "dark" | "auto";
  @Input() toolbar?: ToolbarGroup[] | "none";
  @Input() exports?: ExportFormat[];
  @Input() hideParameters = false;
  @Input() autoRun = true;
  @Input() messages?: Partial<Messages>;

  @Output() readonly ready = new EventEmitter<NovaReportEventMap["nr-ready"]>();
  @Output() readonly rendered = new EventEmitter<NovaReportEventMap["nr-render"]>();
  @Output() readonly reportError = new EventEmitter<NovaReportEventMap["nr-error"]>();
  @Output() readonly parametersChange = new EventEmitter<NovaReportEventMap["nr-parameters-change"]>();
  /** O `CustomEvent` original vai junto: `event.preventDefault()` impede o download automático. */
  @Output() readonly exported = new EventEmitter<{ file: ExportedFile; event: CustomEvent<ExportedFile> }>();
  @Output() readonly pageChange = new EventEmitter<NovaReportEventMap["nr-page-change"]>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly config = inject(NOVA_REPORT_CONFIG, { optional: true }) ?? {};
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private el: NovaReportViewerElement | null = null;
  private readonly off: (() => void)[] = [];

  /** O elemento nativo (para APIs não expostas aqui). */
  get element(): NovaReportViewerElement | null {
    return this.el;
  }

  ngAfterViewInit(): void {
    if (!this.browser) return;
    this.zone.runOutsideAngular(() => {
      defineNovaReportViewer();
      const el = document.createElement("nova-report-viewer");
      this.el = el;
      this.apply();
      const on = <K extends keyof NovaReportEventMap>(type: K, fn: (e: CustomEvent<NovaReportEventMap[K]>) => void) => {
        const h = (e: Event) => this.zone.run(() => fn(e as CustomEvent<NovaReportEventMap[K]>));
        el.addEventListener(type, h);
        this.off.push(() => el.removeEventListener(type, h));
      };
      on("nr-ready", (e) => this.ready.emit(e.detail));
      on("nr-render", (e) => this.rendered.emit(e.detail));
      on("nr-error", (e) => this.reportError.emit(e.detail));
      on("nr-parameters-change", (e) => this.parametersChange.emit(e.detail));
      on("nr-export", (e) => this.exported.emit({ file: e.detail, event: e }));
      on("nr-page-change", (e) => this.pageChange.emit(e.detail));
      this.host.nativeElement.appendChild(el);
    });
  }

  ngOnChanges(): void {
    if (this.el) this.zone.runOutsideAngular(() => this.apply());
  }

  ngOnDestroy(): void {
    this.off.splice(0).forEach((f) => f());
    this.el?.remove();
    this.el = null;
  }

  refresh(): Promise<void> {
    return this.el?.refresh() ?? Promise.resolve();
  }
  print(): Promise<void> {
    return this.el?.print() ?? Promise.resolve();
  }
  export(format: ExportFormat): Promise<ExportedFile | undefined> {
    return this.el?.export(format) ?? Promise.resolve(undefined);
  }
  goToPage(n: number): void {
    this.el?.goToPage(n);
  }
  setZoom(z: number | "fit"): void {
    this.el?.setZoom(z);
  }
  reload(): void {
    this.el?.reload();
  }

  private apply(): void {
    const el = this.el;
    if (!el) return;
    const c = this.config;
    el.serverUrl = this.serverUrl ?? c.serverUrl;
    el.reportId = this.reportId;
    el.report = this.report;
    el.folder = this.folder;
    el.locale = this.locale ?? c.locale;
    el.theme = this.theme ?? c.theme;
    el.toolbar = this.toolbar;
    el.exports = this.exports;
    el.hideParameters = this.hideParameters;
    el.autoRun = this.autoRun;
    el.messages = this.messages;
    el.getToken = this.getToken ?? c.getToken;
    el.parameters = this.parameters ?? {};
    el.fixedParameters = this.fixedParameters ?? {};
  }
}
