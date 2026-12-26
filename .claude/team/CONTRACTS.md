# Contratos do nova-report-component

## API pública do `<nova-report-viewer>` (fonte: `packages/core/src/viewer.ts`)
Referência completa e exemplos: `docs/USO.md` §5. Resumo:
- **Atributos** (refletidos em propriedades): `server-url`, `report-id`, `report`, `folder`, `locale`, `theme`,
  `toolbar`, `exports`, `hide-parameters`, `auto-run`.
- **Propriedades**: `getToken`, `parameters`, `fixedParameters`, `messages`; somente leitura `currentParameters`,
  `pageCount`, `currentPage`.
- **Métodos**: `refresh()`, `print()`, `export(format)`, `goToPage(n)`, `setZoom(z|"fit")`, `reload()`.
- **Eventos**: `nr-ready`, `nr-render`, `nr-error`, `nr-parameters-change`, `nr-export` (cancelável),
  `nr-page-change`.
- **Estilo**: variáveis `--nr-*` (ver USO §6) e partes `toolbar`, `params`, `pages`, `page`, `error`.

Wrappers: React (`onReady`... `onPageChange`, `ref` com os métodos) e Angular (`(ready)`, `(rendered)`,
`(reportError)`, `(parametersChange)`, `(exported)`, `(pageChange)`, métodos no componente).

## Com o nova-report-server (`/api/v1`)
| Uso | Rota |
| :--- | :--- |
| Achar por nome | `GET /reports?q=&recursive=true&limit=500` |
| Parâmetros | `GET /reports/{id}/parameters` |
| Páginas (SVG) | `POST /reports/{id}/preview` `{ parameters }` |
| Listas em cascata | `POST /reports/{id}/parameters/{name}/values` `{ parameters }` |
| Exportar | `POST /reports/{id}/render` `{ format, parameters }` → binário + `Content-Disposition` |

Requisitos do servidor: `NOVA_CORS_ORIGINS` com a origem do hospedeiro (TASK-009 do servidor); token JWT do
usuário em `Authorization: Bearer` (fornecido por `getToken`).
