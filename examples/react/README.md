# Exemplo React

```sh
npm install              # na raiz do monorepo
npm run build            # compila core, react e angular
npm run dev:react        # http://localhost:5173
```

No servidor de relatórios: `NOVA_CORS_ORIGINS=http://localhost:5173`. URL padrão do servidor em
`.env.local` (`VITE_NOVA_SERVER`, ver `.env.example`).

Mostra: props simples, `getToken`, `fixedParameters`, callbacks `on*`, métodos pelo `ref` (`print`, `export`) e
tema por variáveis CSS (`--nr-accent`, `--nr-height`). O login direto é só demonstração.
