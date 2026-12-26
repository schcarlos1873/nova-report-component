# Exemplo Angular (standalone, zoneless)

```sh
npm install              # na raiz do monorepo
npm run build            # compila core, react e angular (o exemplo usa packages/angular/dist)
npm run dev:angular      # http://localhost:4200
```

No servidor de relatórios: `NOVA_CORS_ORIGINS=http://localhost:4200`.

Mostra: `provideNovaReport` com fábrica (usa um serviço injetado para o token), `@Input`/`@Output`, `viewChild`
para chamar `print()`/`export()` e tema por variáveis CSS. O login direto no servidor é só demonstração.
