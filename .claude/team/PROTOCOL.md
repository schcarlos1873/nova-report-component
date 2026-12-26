# Protocolo da equipe NovaComponent

## Ciclo
1. **Briefing**: o `nova-component-orchestrator` abre a tarefa (cópia de `tasks/_TEMPLATE.md`).
2. **Execução**: agentes especializados.
3. **Relatório**: progresso na tarefa e relatório final.

## Padrões
- **Nível de confiança** em toda conclusão importante: `[Certo]`, `[Provável]` ou `[Palpite]`.
- **Idioma**: pt-BR (código, comentários, documentação e mensagens da interface em pt-BR; textos também em en-US e es-ES).
- **Sem commits não pedidos**: não fazer commit, push nem publicar pacotes no npm sem pedido explícito.
- **Documentação**: mudança na API pública atualiza `docs/USO.md` e `CONTRACTS.md` na mesma tarefa.
- **Compatibilidade**: React 18+ e Angular 17+; mudança que quebre a API pública exige nova versão maior.
- **Segredos**: nenhum token real em código, teste, exemplo ou documentação.

## Tarefas
Arquivos em `.claude/team/tasks/`, cada um a partir de `_TEMPLATE.md`.
