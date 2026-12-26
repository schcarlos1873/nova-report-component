# nova-report-component: guia de uso

Visualizador de relatórios do **nova-report-server** para embutir em qualquer sistema web: parâmetros (com
filtros em cascata), paginação, zoom, impressão e exportação (PDF, Excel, CSV, Typst).

| Pacote | Para | Conteúdo |
| :--- | :--- | :--- |
| `@nova-report/core` | qualquer página (HTML/JS, Vue, Svelte...) | Web Component `<nova-report-viewer>` e o cliente `NovaReportClient` |
| `@nova-report/react` | React 18+ | `<NovaReportViewer>` com props, callbacks e `ref` |
| `@nova-report/angular` | Angular 17+ (standalone) | `<nova-report-viewer-ng>` com `@Input`/`@Output` e `provideNovaReport()` |

Os wrappers usam o mesmo Web Component: o comportamento é igual em todos.

## 1. Preparar o servidor

1. **Liberar a origem do sistema hospedeiro** (CORS), no `.env` do nova-report-server:
   ```env
   NOVA_CORS_ORIGINS=https://erp.empresa.com,http://localhost:4200
   ```
   Cada item é exatamente `http(s)://host[:porta]`, sem curinga nem caminho. Reinicie o servidor. Não é preciso
   se o hospedeiro estiver na mesma origem (atrás do mesmo proxy reverso).
2. **Usuário com permissão de execução**: quem abre o relatório precisa de `reports.read` e `reports.execute`
   (papel `browser` ou superior).

## 2. Autenticação (`getToken`)

O componente não faz login. Antes de cada chamada ele pede o token ao hospedeiro:

```ts
getToken: async ({ forceRefresh }) => {
  // forceRefresh = true depois de um 401 (token expirou ou foi recusado): obtenha um novo
  return await meuBackend.tokenDeRelatorios({ forceRefresh });
}
```

- Devolva o JWT (`access_token` de `POST /api/v1/auth/login`) do usuário, obtido pelo **backend** do seu sistema
  (ex.: o backend guarda as credenciais de um usuário de relatórios ou faz o login em nome do usuário).
- Depois de um 401 o componente chama `getToken({ forceRefresh: true })` e repete a requisição **uma vez**.
- **Nunca** entregue ao navegador um token de API `nrt_...`: ele não expira sozinho e dá acesso a tudo o que o
  usuário dono pode fazer.
- O token vai no header `Authorization`; não há cookies (`credentials: "omit"`).

## 3. CSP do sistema hospedeiro

Se o hospedeiro usa Content-Security-Policy, inclua:

```
img-src 'self' blob:;                       # páginas do relatório (SVG via blob:)
connect-src 'self' https://relatorios.empresa.com;   # API do nova-report-server
```

O CSS do componente é aplicado por *constructable stylesheets* e funciona com `style-src 'self'` (sem
`'unsafe-inline'`). A impressão usa um `iframe` oculto `about:blank`, que não precisa de `frame-src`.

## 4. Uso

### HTML + JavaScript

Com bundler:

```js
import "@nova-report/core/register";   // registra <nova-report-viewer>
```

Sem bundler, use o arquivo UMD (`node_modules/@nova-report/core/dist/nova-report.umd.js`, copie para o seu site):

```html
<script src="/vendor/nova-report.umd.js"></script>   <!-- registra o elemento e cria window.NovaReport -->

<nova-report-viewer id="vendas" server-url="https://relatorios.empresa.com"
                    report="Vendas por Região" folder="/Comercial" locale="pt-BR"></nova-report-viewer>
<script>
  const viewer = document.getElementById("vendas");
  viewer.getToken = ({ forceRefresh }) => fetch("/api/token-relatorios" + (forceRefresh ? "?novo=1" : ""))
    .then((r) => r.json()).then((j) => j.token);
  viewer.fixedParameters = { empresa: 12 };             // sempre enviado, não aparece na barra
  viewer.parameters = { inicio: "2026-01-01" };         // valor inicial, o usuário pode mudar
  viewer.addEventListener("nr-render", (e) => console.log(e.detail.pageCount, "páginas"));
</script>
```

Exemplo completo: `examples/html` (`npm run dev:html`).

### React

```tsx
import { useRef } from "react";
import { NovaReportViewer, type NovaReportViewerHandle } from "@nova-report/react";

export function Vendas({ empresa }: { empresa: number }) {
  const ref = useRef<NovaReportViewerHandle>(null);
  return (
    <>
      <button onClick={() => ref.current?.print()}>Imprimir</button>
      <NovaReportViewer
        ref={ref}
        serverUrl="https://relatorios.empresa.com"
        report="Vendas por Região"
        folder="/Comercial"
        getToken={getToken}                       // função estável (fora do componente ou useCallback)
        fixedParameters={{ empresa }}             // objeto novo com o mesmo conteúdo não recarrega
        exports={["pdf", "xlsx"]}
        style={{ ["--nr-height" as string]: "75vh" }}
        onRender={(d) => console.log(d.pageCount)}
        onError={(d) => console.error(d.phase, d.error)}
      />
    </>
  );
}
```

Funciona com SSR (Next.js etc.): o elemento só é registrado no navegador. Exemplo: `examples/react`.

### Angular

```ts
// main.ts
bootstrapApplication(AppComponent, {
  providers: [
    provideNovaReport(() => {
      const auth = inject(AuthService);               // fábrica: roda no contexto de injeção
      return { serverUrl: environment.relatorios, locale: "pt-BR", getToken: (c) => auth.tokenRelatorios(c.forceRefresh) };
    }),
  ],
});
```

```ts
@Component({
  standalone: true,
  imports: [NovaReportViewerComponent],
  template: `
    <button (click)="viewer.print()">Imprimir</button>
    <nova-report-viewer-ng #viewer report="Vendas por Região" folder="/Comercial"
      [fixedParameters]="{ empresa: empresaId }" [exports]="['pdf', 'xlsx']"
      (rendered)="onRendered($event)" (reportError)="onError($event)" />
  `,
})
export class VendasComponent { empresaId = 12; /* ... */ }
```

Os inputs têm prioridade sobre `provideNovaReport`. O elemento roda fora da zona do Angular (rolagem e zoom não
disparam detecção de mudanças); funciona também em apps *zoneless*. Exemplo: `examples/angular`.

## 5. Referência

### Atributos / props / inputs

| Atributo (HTML) | React / Angular | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `server-url` | `serverUrl` | string | — | URL do servidor (com ou sem `/api/v1`) |
| `report-id` | `reportId` | string | — | Id do relatório (mais rápido; dispensa a busca) |
| `report` | `report` | string | — | Nome do relatório (sem diferenciar maiúsculas) ou caminho `/Pasta/Nome` |
| `folder` | `folder` | string | — | Pasta, quando há nomes repetidos (`/Comercial`) |
| `locale` | `locale` | `pt-BR` \| `en-US` \| `es-ES` | idioma do navegador | Textos da interface |
| `theme` | `theme` | `light` \| `dark` \| `auto` | `auto` | Tema; `auto` segue o sistema |
| `toolbar` | `toolbar` | lista de `nav,zoom,refresh,print,export` ou `none` | todos | Grupos da barra |
| `exports` | `exports` | lista de `pdf,xlsx,csv,typst` | todos | Botões de exportação |
| `hide-parameters` | `hideParameters` | booleano | falso | Esconde a barra de parâmetros |
| `auto-run="false"` | `autoRun={false}` | booleano | verdadeiro | Não renderiza sozinho; espera Aplicar ou `refresh()` |

### Propriedades (só por JavaScript)

| Propriedade | Tipo | Descrição |
| :--- | :--- | :--- |
| `getToken` | `({ forceRefresh }) => string \| null \| Promise<...>` | Token de cada chamada. Trocar a função não recarrega |
| `parameters` | `Record<string, unknown>` | Valores iniciais. Mudar o conteúdo recarrega |
| `fixedParameters` | `Record<string, unknown>` | Sempre enviados, ocultos na barra (ex.: empresa do usuário) |
| `messages` | `Partial<Messages>` | Sobrescreve textos (chaves `pv.*` e `pp.*`) |
| `currentParameters` | somente leitura | Valores enviados ao servidor (barra + fixos) |
| `pageCount`, `currentPage` | somente leitura | Páginas renderizadas e atual |

Os valores seguem o tipo do parâmetro no `.nrep`: datas `AAAA-MM-DD`, números, booleanos, listas para
parâmetros de vários valores. Parâmetros omitidos usam o padrão do relatório.

### Métodos

| Método | Descrição |
| :--- | :--- |
| `refresh()` | Renderiza de novo com os valores atuais |
| `print()` | Abre a caixa de impressão do navegador com as páginas, no tamanho de papel do relatório |
| `export(format)` | Gera o arquivo no servidor e baixa; devolve `{ blob, fileName, format, executionId }` |
| `goToPage(n)` / `setZoom(z \| "fit")` | Navegação e zoom (0,3 a 3) |
| `reload()` | Recarrega a definição do relatório (ex.: nova versão publicada) |

### Eventos (`bubbles`, `composed`)

| Evento | React | Angular | `detail` |
| :--- | :--- | :--- | :--- |
| `nr-ready` | `onReady` | `(ready)` | `{ reportId, report, parameters }` |
| `nr-render` | `onRender` | `(rendered)` | `{ pageCount, renderTimeMs, warnings, executionId, result }` |
| `nr-error` | `onError` | `(reportError)` | `{ error, phase: load\|render\|export\|print\|values }` |
| `nr-parameters-change` | `onParametersChange` | `(parametersChange)` | `{ values }` |
| `nr-export` (cancelável) | `onExport(file, event)` | `(exported)` → `{ file, event }` | `{ blob, fileName, format, executionId }` |
| `nr-page-change` | `onPageChange` | `(pageChange)` | `{ page, pageCount }` |

Para tratar o arquivo exportado você mesmo (enviar por e-mail, anexar), chame `event.preventDefault()` no
`nr-export`: o download automático não acontece.

`error` é um `NovaReportError` com `status` (0 = rede/CORS), `code` (`unauthorized`, `forbidden`, `not_found`,
`busy`, `timeout`, `render_failed`, `ambiguous`...) e `message` do servidor.

## 6. Aparência

Variáveis CSS (no elemento ou em qualquer ancestral):

| Variável | Uso |
| :--- | :--- |
| `--nr-height` | Altura do visualizador (padrão `600px`) |
| `--nr-accent`, `--nr-accent-hover`, `--nr-accent-soft` | Cor de destaque (botão Aplicar, foco, página atual) |
| `--nr-bg`, `--nr-text`, `--nr-muted`, `--nr-border`, `--nr-border-strong` | Painéis e textos |
| `--nr-viewer-bg` | Fundo atrás das páginas |
| `--nr-font`, `--nr-radius` | Fonte e arredondamento |

Partes para `::part()`: `toolbar`, `params`, `pages`, `page`, `error`.

```css
nova-report-viewer { --nr-height: calc(100vh - 120px); --nr-accent: #7c3aed; }
nova-report-viewer::part(toolbar) { background: #f8fafc; }
```

As páginas do relatório ficam brancas nos dois temas (papel).

## 7. Uso do cliente sem interface

```ts
import { NovaReportClient } from "@nova-report/core";
const api = new NovaReportClient({ serverUrl, getToken });
const r = await api.findReport("Vendas por Região", "/Comercial");
const file = await api.render(r.id, "pdf", { empresa: 12 });   // { blob, fileName }
```

## 8. Problemas comuns

| Sintoma | Causa e solução |
| :--- | :--- |
| "não foi possível acessar ... (origem não liberada em NOVA_CORS_ORIGINS)" | Origem do hospedeiro fora de `NOVA_CORS_ORIGINS`, servidor fora do ar ou `connect-src` da CSP |
| Páginas em branco / imagem quebrada | CSP sem `img-src blob:` |
| 401 em toda chamada | `getToken` devolve `null` ou um token vencido; confira `forceRefresh` |
| 403 | O usuário do token não tem `reports.execute` |
| "há N relatórios ..." | Nome repetido em pastas diferentes: informe `folder` ou use `report-id` |
| Barra espera "Preencha os parâmetros" | Há parâmetro obrigatório sem valor nem padrão; informe em `parameters`/`fixedParameters` |
| Altura zero ou muito pequena | Defina `--nr-height` (ou `height`) no elemento |

## 9. Segurança (como o componente se protege)

- Páginas SVG exibidas com `<img src="blob:">`: não executam script nem seguem links; nada do servidor entra por
  `innerHTML`.
- Shadow DOM: estilos do hospedeiro não quebram o componente e vice-versa.
- Requisições antigas são canceladas (`AbortController`); URLs `blob:` são liberadas a cada renderização e ao
  remover o elemento.
- Nome do arquivo exportado é sanitizado (sem `/`, `\` ou caracteres de controle).
