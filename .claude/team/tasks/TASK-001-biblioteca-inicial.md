# Task

## Task ID: TASK-001
## Assigned Agent: nova-component-orchestrator
## Status: DONE

### Briefing
Criar a biblioteca para exibir relatórios do nova-report-server embutidos em sistemas web (Angular, React,
HTML+JS), com exemplos e documentação de uso. Decisões: autenticação por `getToken()` genérico; CORS no servidor
(`NOVA_CORS_ORIGINS`, TASK-009 do servidor); React 18+ e Angular 17+.

### Progress
- [x] core: cliente, Web Component, cascata, impressão (iframe), i18n (3 idiomas), tema (nova-component-core)
- [x] react: `<NovaReportViewer>` (nova-component-react)
- [x] angular: `<nova-report-viewer-ng>` + `provideNovaReport` via ng-packagr (nova-component-angular)
- [x] exemplos html, react, angular
- [x] testes: 16 no core, 1 no React; builds; E2E Chrome headless nos 3 exemplos (nova-component-qa)
- [x] docs/USO.md, README, CONTRACTS, skills (nova-component-docs)

### Final Report
[Certo] Nos três exemplos, contra um servidor real com CORS: renderiza, altera parâmetro, exporta PDF; sem
erros de console nem de CSP (exemplo HTML com `style-src 'self'`).
[Certo] Wrapper Angular compilado com `minVersion 14.0.0` (consumível por Angular 17+).
[Provável] Caixa de impressão real não testada (headless); `printCss` coberto por teste.
[Provável] Cascata testada com servidor falso; não houve fonte de dados com listas no E2E.
