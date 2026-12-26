# nova-report-component

Visualizador embutível de relatórios do **nova-report-server** para Angular, React e HTML/JavaScript.

```html
<nova-report-viewer server-url="https://relatorios.empresa.com" report="Vendas por Região"></nova-report-viewer>
```

- `packages/core`: Web Component `<nova-report-viewer>` + cliente da API (sem dependências).
- `packages/react`: `<NovaReportViewer>` (React 18+).
- `packages/angular`: `<nova-report-viewer-ng>` + `provideNovaReport()` (Angular 17+).
- `examples/html`, `examples/react`, `examples/angular`: sistemas hospedeiros de exemplo.

**Guia de uso completo: [docs/USO.md](docs/USO.md).**

## Desenvolvimento

```sh
npm install
npm run build        # core → react → angular
npm test             # vitest (core + react)
npm run typecheck
npm run dev:html     # http://localhost:5500
npm run dev:react    # http://localhost:5173
npm run dev:angular  # http://localhost:4200
```

Para os exemplos, rode um nova-report-server com `NOVA_CORS_ORIGINS` contendo a origem do exemplo.
