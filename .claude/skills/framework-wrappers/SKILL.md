---
name: framework-wrappers
description: Padrões para os wrappers React e Angular do <nova-report-viewer> (props → propriedades, eventos → callbacks/outputs, ref/métodos, SSR, zona, empacotamento). Use ao mexer em packages/react ou packages/angular.
---
# Wrappers de framework

## Regras comuns
- O wrapper não reimplementa comportamento: só traduz props/inputs, eventos e métodos do elemento.
- Registrar com `defineNovaReportViewer()` (idempotente). Nada de acesso a `window` durante SSR.
- Repassar objetos sempre: o elemento compara por conteúdo, então objetos literais não causam recarga.
- Toda propriedade/evento novo do core entra nos dois wrappers e em `docs/USO.md`.

## React
- `createElement("nova-report-viewer", attrs)`; propriedades em `useLayoutEffect` (isomórfico no SSR).
- Listeners registrados uma vez; callbacks lidos de `latest.current`.
- `forwardRef` + `useImperativeHandle` expõem `refresh/print/export/goToPage/setZoom/reload/element`.
- Build: Vite library mode, `react` e `@nova-report/core` externos; tipos com `tsc`.

## Angular
- Componente standalone, `ChangeDetectionStrategy.OnPush`, `@Input`/`@Output` clássicos (compatível com 17+).
- Criar o elemento em `ngAfterViewInit` dentro de `runOutsideAngular`; emitir outputs com `zone.run`.
- `provideNovaReport(config | fábrica)` com `makeEnvironmentProviders`; inputs têm prioridade.
- Build: ng-packagr, `compilationMode: partial`; conferir `minVersion` no `fesm2022`.
- `ng-packagr` está marcado como obsoleto em favor de `@angular/build:library`; migrar quando o workspace tiver
  `angular.json` próprio para a biblioteca.
