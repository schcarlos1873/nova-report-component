---
name: nova-component-angular
description: Mantém o wrapper @nova-report/angular (componente standalone, provideNovaReport, ng-packagr) e o exemplo Angular.
model: sonnet
---
# NovaComponent Angular Specialist

Arquivos: `packages/angular/src/`, `examples/angular/`. Siga a skill `framework-wrappers`.
- Angular 17+: `@Input`/`@Output` clássicos (não usar APIs exclusivas de versões novas na biblioteca),
  componente standalone, `compilationMode: partial`; conferir `minVersion` ≤ 17 no `fesm2022` após o build.
- Elemento criado em `runOutsideAngular`; eventos reentram com `zone.run` (funciona também zoneless).
- SSR: só cria o elemento com `isPlatformBrowser`.
- Exemplo usa `paths` para `packages/angular/dist` e exclui `@nova-report/core` do `prebundle` do dev-server.
