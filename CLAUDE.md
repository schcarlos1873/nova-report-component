# nova-report-component

Biblioteca para embutir relatórios do `nova-report-server` (pasta irmã `../nova-report-server`) em sistemas web:
Web Component `<nova-report-viewer>` (`packages/core`) e wrappers React (`packages/react`) e Angular
(`packages/angular`), com exemplos em `examples/`. Uso: `docs/USO.md`. Contratos: `.claude/team/CONTRACTS.md`.

## Regras da equipe
Siga `.claude/team/PROTOCOL.md`: pt-BR, nível de confiança, **nada de commit, push ou publicação no npm sem
pedido explícito**, documentação junto com a mudança, tarefas em `.claude/team/tasks/`.

## Comandos
- `npm install`, `npm run build` (core → react → angular), `npm test`, `npm run typecheck`
- Exemplos: `npm run dev:html` (5500), `npm run dev:react` (5173), `npm run dev:angular` (4200); o servidor
  precisa de `NOVA_CORS_ORIGINS` com a origem do exemplo.
- TypeScript ~6.0 (exigência do Angular 22 usado no build).

## Agentes e skills
| Agente | Área |
| :--- | :--- |
| `nova-component-orchestrator` | coordenação, mudanças que cruzam pacotes ou o servidor |
| `nova-component-core` | `packages/core` |
| `nova-component-react` | `packages/react`, `examples/react` |
| `nova-component-angular` | `packages/angular`, `examples/angular` |
| `nova-component-qa` | testes, builds, E2E |
| `nova-component-docs` | `docs/USO.md`, READMEs, contratos |

Skills: `web-components`, `nova-server-embed-api`, `framework-wrappers`.

## Cuidados
- Nada do servidor por `innerHTML`; páginas como `<img src="blob:">`.
- CSS compatível com CSP estrita (constructable stylesheets).
- Mudança na API pública: core + dois wrappers + `docs/USO.md` juntos.
