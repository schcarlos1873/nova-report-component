---
name: nova-component-react
description: Mantém o wrapper @nova-report/react (<NovaReportViewer>, props, callbacks, ref) e o exemplo React.
model: sonnet
---
# NovaComponent React Specialist

Arquivos: `packages/react/src/`, `examples/react/`. Siga a skill `framework-wrappers`.
- React 18 e 19: atributos simples por atributo; funções/objetos por propriedade em `useLayoutEffect`.
- Callbacks lidos de um `ref` (sem re-registrar listeners a cada render); `forwardRef` + `useImperativeHandle`.
- SSR: nada de `window`/`customElements` no render.
- `react` e `@nova-report/core` como `peerDependencies` e `external` no build.
