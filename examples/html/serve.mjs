// Servidor estático mínimo (sem dependências) para o exemplo HTML: http://localhost:5500
// Serve esta pasta e o build do core em /core/ (packages/core/dist).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const roots = { "/core/": resolve(here, "../../packages/core/dist"), "/": here };
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".map": "application/json", ".css": "text/css" };
const port = Number(process.env.PORT ?? 5500);

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const [prefix, dir] = Object.entries(roots).find(([p]) => url.pathname.startsWith(p));
  const rel = normalize(decodeURIComponent(url.pathname.slice(prefix.length)) || "index.html");
  const file = join(dir, rel === "." ? "index.html" : rel);
  if (!file.startsWith(dir)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": types[extname(file)] ?? "application/octet-stream",
      "cache-control": "no-store",
      // CSP de exemplo para um hospedeiro: blob: para as páginas, connect-src para o servidor de relatórios
      "content-security-policy": `default-src 'self'; img-src 'self' blob: data:; style-src 'self'; connect-src 'self' ${process.env.NOVA_SERVER ?? "http://localhost:8080"}`,
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("não encontrado");
  }
}).listen(port, () => console.log(`exemplo HTML em http://localhost:${port}`));
