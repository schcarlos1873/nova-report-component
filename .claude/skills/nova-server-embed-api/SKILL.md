---
name: nova-server-embed-api
description: Como o componente embutido conversa com o nova-report-server (rotas, getToken, CORS, CSP do hospedeiro, erros). Use ao mexer em packages/core/src/client.ts ou ao diagnosticar integração.
---
# API do servidor para o componente embutido

Referência: `../nova-report-server/docs/API.md` (seções "Uso embutido", "Pré-visualização", "Valores de parâmetro").

## Autenticação
- `getToken({ forceRefresh })` antes de cada chamada; após 401, uma nova tentativa com `forceRefresh: true`.
- JWT de `POST /auth/login` (60 min, sem refresh token). Tokens `nrt_` são para automação no servidor, nunca no navegador.
- `fetch` com `credentials: "omit"` e `mode: "cors"`.

## CORS e CSP
- Servidor: `NOVA_CORS_ORIGINS` (origens exatas). Expõe `Content-Disposition` e `X-Execution-Id`.
- Hospedeiro: `connect-src <servidor>` e `img-src blob:`.
- Falha de rede/CORS aparece como `NovaReportError` `status 0`, `code "network"`.

## Erros
Envelope `{ error, message, issues? }`. Códigos relevantes: `unauthorized` (401), `forbidden` (403), `not_found`
(404), `invalid_report`/`render_failed` (422), `busy` (503, mensagem própria), `timeout` (504).

## Respostas
- Preview: `{ pageCount, pagesSvg[], pageWidthMm, pageHeightMm, renderTimeMs, stats, warnings, executionId }`.
- Valores: `{ values: [{value,label}], truncated, waitingFor }` (`waitingFor` = pais sem valor).
