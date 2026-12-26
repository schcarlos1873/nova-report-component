// Exemplo sem build: importa o módulo ESM do core e registra o elemento.
// Em produção use `import "@nova-report/core/register"` (bundler) ou o arquivo UMD (`nova-report.umd.js`).
import { defineNovaReportViewer, NovaReportError } from "/core/register.js";

defineNovaReportViewer();

const viewer = document.getElementById("viewer");
const log = (msg) => {
  const li = document.createElement("li");
  li.textContent = `${new Date().toLocaleTimeString()} ${msg}`;
  document.getElementById("log").prepend(li);
};

// --- token: SÓ PARA DEMONSTRAÇÃO faz login direto no servidor e guarda o JWT em memória.
// Em produção, obtenha o token pelo backend do seu sistema (nunca coloque um token nrt_ no navegador).
let token = null;
let credentials = null;
async function login() {
  const res = await fetch(`${credentials.server}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: credentials.user, password: credentials.pass }),
  });
  if (!res.ok) throw new NovaReportError(res.status, "login", "usuário ou senha inválidos");
  token = (await res.json()).access_token;
  return token;
}
viewer.getToken = async ({ forceRefresh }) => (token && !forceRefresh ? token : login());

document.getElementById("setup").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.currentTarget);
  credentials = { server: String(f.get("server")).replace(/\/+$/, ""), user: f.get("user"), pass: f.get("pass") };
  token = null;
  viewer.setAttribute("server-url", credentials.server);
  viewer.setAttribute("report", String(f.get("report")));
});

viewer.addEventListener("nr-ready", (e) => {
  log(`pronto: ${e.detail.report?.folder ?? ""}/${e.detail.report?.name ?? e.detail.reportId} (${e.detail.parameters.length} parâmetro(s))`);
  document.getElementById("print").disabled = false;
  document.getElementById("pdf").disabled = false;
});
viewer.addEventListener("nr-render", (e) => log(`renderizado: ${e.detail.pageCount} página(s) em ${e.detail.renderTimeMs} ms`));
viewer.addEventListener("nr-parameters-change", (e) => log(`parâmetros: ${JSON.stringify(e.detail.values)}`));
viewer.addEventListener("nr-page-change", (e) => log(`página ${e.detail.page}/${e.detail.pageCount}`));
viewer.addEventListener("nr-export", (e) => log(`exportado: ${e.detail.fileName} (${e.detail.blob.size} bytes)`));
viewer.addEventListener("nr-error", (e) => log(`erro (${e.detail.phase}): ${e.detail.error.message}`));

document.getElementById("print").addEventListener("click", () => viewer.print());
document.getElementById("pdf").addEventListener("click", () => viewer.export("pdf"));
