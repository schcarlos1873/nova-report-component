# Exemplo HTML + JavaScript

Sem build. Na raiz do monorepo:

```sh
npm install
npm run dev:html        # compila o core e abre http://localhost:5500
```

No servidor de relatórios, libere a origem: `NOVA_CORS_ORIGINS=http://localhost:5500`.
Informe servidor, usuário, senha e o nome do relatório e clique em **Abrir**.

O login direto no servidor é só para demonstração; em produção o token vem do backend do seu sistema.
O `serve.mjs` também envia uma CSP de exemplo (`img-src blob:` e `connect-src <servidor>`), como um hospedeiro real.
