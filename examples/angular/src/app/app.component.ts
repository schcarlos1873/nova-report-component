import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from "@angular/core";
import { NovaReportViewerComponent, type NovaReportEventMap } from "@nova-report/angular";
import { AuthService } from "./auth.service";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [NovaReportViewerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Sistema hospedeiro (Angular)</h1>
      <form class="setup" (submit)="open($event, server.value, user.value, pass.value, report.value)">
        <label>Servidor <input #server [value]="auth.server" required /></label>
        <label>Usuário <input #user autocomplete="username" required /></label>
        <label>Senha <input #pass type="password" autocomplete="current-password" required /></label>
        <label>Relatório <input #report placeholder="Nome ou /Pasta/Nome" required /></label>
        <button>Abrir</button>
        <span class="spacer"></span>
        <button type="button" [disabled]="!ready()" (click)="viewer()?.print()">Imprimir</button>
        <button type="button" [disabled]="!ready()" (click)="viewer()?.export('pdf')">PDF</button>
      </form>

      @if (reportName(); as name) {
        <nova-report-viewer-ng
          class="viewer"
          [serverUrl]="auth.server"
          [report]="name"
          [toolbar]="['nav', 'zoom', 'refresh', 'print', 'export']"
          [exports]="['pdf', 'xlsx']"
          (ready)="onReady($event)"
          (rendered)="add('renderizado: ' + $event.pageCount + ' página(s) em ' + $event.renderTimeMs + ' ms')"
          (parametersChange)="add('parâmetros: ' + json($event.values))"
          (exported)="add('exportado: ' + $event.file.fileName)"
          (reportError)="add('erro (' + $event.phase + '): ' + $event.error.message)"
        />
      } @else {
        <p class="empty">Informe os dados e clique em Abrir.</p>
      }

      <h2>Eventos</h2>
      <ol class="log">
        @for (l of log(); track $index) {
          <li>{{ l }}</li>
        }
      </ol>
    </main>
  `,
  styles: [
    `
      main { padding: 16px 24px; }
      h1 { font-size: 18px; margin: 0 0 12px; }
      .setup { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; margin-bottom: 12px; }
      .setup label { display: flex; flex-direction: column; font-size: 12px; gap: 2px; }
      .spacer { flex: 1; }
      .viewer { --nr-height: 70vh; --nr-accent: #dc2626; }
      .empty { padding: 48px; text-align: center; color: #64748b; background: #fff; border: 1px dashed #cbd5e1; }
      .log { font: 12px ui-monospace, monospace; max-height: 160px; overflow: auto; background: #fff; padding: 8px 8px 8px 32px; border: 1px solid #e2e8f0; }
    `,
  ],
})
export class AppComponent {
  protected readonly auth = inject(AuthService);
  protected readonly viewer = viewChild(NovaReportViewerComponent);
  protected readonly reportName = signal<string | null>(null);
  protected readonly ready = signal(false);
  protected readonly log = signal<string[]>([]);

  open(e: Event, server: string, user: string, pass: string, report: string): void {
    e.preventDefault();
    this.auth.configure(server, user, pass);
    this.ready.set(false);
    this.reportName.set(null);
    queueMicrotask(() => this.reportName.set(report.trim()));
  }

  onReady(d: NovaReportEventMap["nr-ready"]): void {
    this.ready.set(true);
    this.add(`pronto: ${d.parameters.length} parâmetro(s)`);
  }

  add(m: string): void {
    this.log.update((l) => [`${new Date().toLocaleTimeString()} ${m}`, ...l].slice(0, 50));
  }

  json(v: unknown): string {
    return JSON.stringify(v);
  }
}
