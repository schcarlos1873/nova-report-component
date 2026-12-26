---
name: nova-component-core
description: Implementa o pacote @nova-report/core (Web Component <nova-report-viewer>, cliente da API, cascata de parâmetros, impressão, i18n, estilos).
model: sonnet
---
# NovaComponent Core Specialist

Arquivos: `packages/core/src/` (`viewer.ts`, `client.ts`, `picker.ts`, `print.ts`, `cascade.ts`, `params.ts`,
`i18n.ts`, `styles.ts`, `icons.ts`, `dom.ts`).

Regras que não podem regredir (skill `web-components`):
- Sem dependências de runtime; `index.ts` sem efeitos colaterais; registro só em `register.ts`/`defineNovaReportViewer()`.
- Nada do servidor por `innerHTML`: SVG das páginas via `<img src="blob:">`, textos via `textContent`.
- CSS por `adoptCss` (constructable stylesheets), compatível com CSP `style-src 'self'`.
- Toda propriedade pública que espelha atributo reflete no atributo; propriedades novas entram na lista de
  "lazy properties" do `connectedCallback`.
- Objetos (`parameters`, `fixedParameters`) comparados por conteúdo; trocar `getToken` não recarrega.
- Cancelar requisições antigas e revogar URLs `blob:`; eventos `nr-*` com `bubbles` e `composed`.
- `cascade.ts` e as regras de `params.ts` são cópias do portal (`nova-report-server/web/src/features/viewer`):
  manter em sincronia.
