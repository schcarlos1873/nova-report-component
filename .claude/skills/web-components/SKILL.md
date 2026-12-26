---
name: web-components
description: Boas práticas de Web Components usadas no <nova-report-viewer> (Shadow DOM, atributos x propriedades, ciclo de vida, eventos, CSP, acessibilidade). Use ao mexer em packages/core/src/viewer.ts, picker.ts ou styles.ts.
---
# Web Components no nova-report-component

## Ciclo de vida
- `constructor`: só monta o Shadow DOM (nada de atributos ou rede).
- `connectedCallback`: promove "lazy properties" (definidas antes do registro), aplica idioma e agenda a carga.
- `attributeChangedCallback`: atributos de identidade (`server-url`, `report-id`, `report`, `folder`) recarregam;
  `toolbar`/`exports`/`locale` só redesenham.
- `disconnectedCallback`: aborta requisições, fecha popups, revoga URLs `blob:`.
- Cargas agendadas por microtask (várias mudanças seguidas = uma carga).

## Atributos x propriedades
- Strings e booleanos simples: atributo + propriedade refletida (React 19 e Angular atribuem propriedades).
- Funções e objetos: só propriedade (`getToken`, `parameters`, `fixedParameters`, `messages`).
- Nunca use nomes de campos internos iguais a atributos públicos (React 19 atribui por `prop in element`).

## Eventos
`CustomEvent` com prefixo `nr-`, `bubbles: true`, `composed: true`; `cancelable` só onde o hospedeiro pode
impedir a ação padrão (`nr-export`).

## Estilo e CSP
- CSS por constructable stylesheet (`adoptCss`); `<style>` só como fallback. Ajustes dinâmicos por CSSOM
  (`el.style.x = ...`), nunca `setAttribute("style")`.
- Tema por variáveis: padrões internos `--_x: var(--nr-x, padrão)` para o hospedeiro poder definir `--nr-x` em
  qualquer ancestral.
- `::part()` para os blocos principais.

## Acessibilidade
Botões de ícone com `aria-label` e `title`; `role="toolbar"`, `role="alert"`/`status`; listas com
`role="listbox"`/`option` e teclado (setas, Enter, Espaço, Esc); foco visível; `prefers-reduced-motion`.
