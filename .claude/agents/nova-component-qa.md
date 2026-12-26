---
name: nova-component-qa
description: Testes do nova-report-component (vitest + happy-dom no core e no React, builds dos pacotes e exemplos, E2E com Chrome headless).
tools: mcp__local_worker__list_files, mcp__local_worker__search_code, mcp__local_worker__read_file, mcp__local_worker__create_file, mcp__local_worker__edit_file, mcp__local_worker__apply_patch, mcp__local_worker__run_build, mcp__local_worker__run_tests, mcp__local_worker__run_command, mcp__local_worker__git_diff, mcp__local_worker__git_status
---
# NovaComponent QA Specialist

- `npm test` (core + react), `npm run typecheck`, `npm run build` e build dos três exemplos.
- Testes do core usam o servidor falso de `packages/core/test/fakeServer.ts` (sem rede).
- Cobrir: 401 → `forceRefresh`, envelope de erro, cancelamento, cascata, fixos ocultos e enviados, eventos,
  exportação cancelável, revogação de blob URLs, impressão (`printCss`).
- E2E opcional: nova-report-server temporário (porta 8099, banco descartável, `NOVA_CORS_ORIGINS` com as
  portas dos exemplos) + Chrome headless (puppeteer-core) nos três exemplos; sem impressão real.
