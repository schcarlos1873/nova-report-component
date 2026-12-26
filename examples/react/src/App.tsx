import { useMemo, useRef, useState, type FormEvent } from "react";
import { NovaReportViewer, type NovaReportViewerHandle, type TokenProvider } from "@nova-report/react";
import { createTokenProvider } from "./auth";

const DEFAULT_SERVER = import.meta.env.VITE_NOVA_SERVER ?? "http://localhost:8080";

interface Session {
  server: string;
  report: string;
  getToken: TokenProvider;
}

export function App() {
  const viewer = useRef<NovaReportViewerHandle>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [fixedJson, setFixedJson] = useState("{}");
  const [log, setLog] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const add = (m: string) => setLog((l) => [`${new Date().toLocaleTimeString()} ${m}`, ...l].slice(0, 50));

  // parâmetros fixos (ex.: empresa do usuário logado no sistema hospedeiro): enviados e ocultos na barra
  const fixedParameters = useMemo(() => {
    try {
      return JSON.parse(fixedJson) as Record<string, unknown>;
    } catch {
      return {};
    }
  }, [fixedJson]);

  function open(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const server = String(f.get("server")).replace(/\/+$/, "");
    setReady(false);
    setSession({ server, report: String(f.get("report")), getToken: createTokenProvider(server, String(f.get("user")), String(f.get("pass"))) });
  }

  return (
    <main>
      <h1>Sistema hospedeiro (React)</h1>
      <form className="setup" onSubmit={open}>
        <label>Servidor <input name="server" defaultValue={DEFAULT_SERVER} required /></label>
        <label>Usuário <input name="user" autoComplete="username" required /></label>
        <label>Senha <input name="pass" type="password" autoComplete="current-password" required /></label>
        <label>Relatório <input name="report" placeholder="Nome ou /Pasta/Nome" required /></label>
        <label>
          Parâmetros fixos (JSON) <input value={fixedJson} onChange={(e) => setFixedJson(e.target.value)} />
        </label>
        <button>Abrir</button>
        <span className="spacer" />
        <button type="button" disabled={!ready} onClick={() => viewer.current?.print()}>Imprimir (ref)</button>
        <button type="button" disabled={!ready} onClick={() => viewer.current?.export("xlsx")}>Excel (ref)</button>
      </form>

      {session ? (
        <NovaReportViewer
          ref={viewer}
          className="viewer"
          serverUrl={session.server}
          report={session.report}
          getToken={session.getToken}
          fixedParameters={fixedParameters}
          locale="pt-BR"
          exports={["pdf", "xlsx", "csv"]}
          onReady={(d) => {
            setReady(true);
            add(`pronto: ${d.parameters.length} parâmetro(s)`);
          }}
          onRender={(d) => add(`renderizado: ${d.pageCount} página(s) em ${d.renderTimeMs} ms`)}
          onParametersChange={(d) => add(`parâmetros: ${JSON.stringify(d.values)}`)}
          onExport={(file) => add(`exportado: ${file.fileName}`)}
          onError={(d) => add(`erro (${d.phase}): ${d.error.message}`)}
        />
      ) : (
        <p className="empty">Informe os dados e clique em Abrir.</p>
      )}

      <h2>Eventos</h2>
      <ol className="log">{log.map((l, i) => <li key={i}>{l}</li>)}</ol>
    </main>
  );
}
