# Equipe de engenharia no Codex

Abra o projeto confiável na raiz do repositório e inicie uma conversa nova no Codex. No terminal interativo, execute `codex` nessa pasta. Digite `$run-team --smoke-test` no chat. O Tech Lead deve identificar os dois perfis, iniciar duas threads e receber os relatórios. Na interface gráfica, abra as threads dos subagentes. No CLI, use `/subagents` para consultar a atividade e alternar entre elas.

## Arquitetura e configuração

```mermaid
flowchart LR
    U[Responsável] --> L[Tech Lead na sessão principal]
    S[OpenSpec e ADRs] --> L
    S --> D[developer]
    S --> Q[qa]
    L -->|Tarefa e arquivos| D
    D -->|Entrega e testes| L
    L -->|Critérios e estado integrado| Q
    Q -->|Evidência e veredito| L
    L -->|Registro| H[Histórico local]
    L -->|Checkbox verificado| T[tasks.md]
```

A [skill](../../.agents/skills/run-team/SKILL.md) contém o fluxo. O [developer](../../.codex/agents/developer.toml) implementa e testa. O [QA](../../.codex/agents/qa.toml) deriva as expectativas diretamente das fontes, verifica a entrega e pode criar testes independentes nos diretórios atribuídos. O Tech Lead revisa os arquivos, coordena correções, registra evidências e é o único autorizado a marcar tarefas.

O [config.toml](../../.codex/config.toml) usa `agents.enabled` e `agents.max_concurrent_threads_per_session = 4`. O limite nativo conta threads de subagentes abertas. A skill usa até dois developers e um QA, além da sessão principal. O CLI 0.180.0-alpha.5.1 identifica `features.multi_agent` como deprecated. A configuração mantém `features.goals`. Os perfis herdam modelo, esforço, sandbox e política de aprovação da sessão. Desabilitam apps, plugins, memories e pedidos de elevação pelo agente.

O Codex aplica o sandbox da sessão inteira. Ownership, proibição de delegação pelos workers e exclusividade dos checkboxes são instruções verificadas pelo Tech Lead. Atribuições por arquivo não constituem uma ACL. A execução pressupõe um coordenador por workspace. O histórico local não oferece lock distribuído.

Referências oficiais do Codex sobre [subagentes](https://learn.chatgpt.com/docs/agent-configuration/subagents) e [skills](https://developers.openai.com/codex/skills).

## Invocações

Substitua `nome-da-change` por um diretório de `openspec/changes/`. Os argumentos abaixo pertencem ao chat.

| Mensagem | Efeito |
| --- | --- |
| `$run-team --smoke-test` | Inspeção de package.json e openspec/config.yaml com dois agentes reais |
| `$run-team nome-da-change --plan-only` | Plano, dependências e matriz de verificação |
| `$run-team nome-da-change` | Implementação com um developer e QA |
| `$run-team nome-da-change --developers 2` | Permite duas entregas independentes em paralelo |
| `$run-team nome-da-change --qa-only` | Validação da versão atual sem editar a change |
| `$run-team nome-da-change --resume` | Retomada com reconciliação do histórico e arquivos |

## Ciclo de execução

```mermaid
flowchart TD
    A[Proposta, design, specs, tarefas e ADRs aceitos] --> B[Baseline e plano]
    B --> C[Delegar tarefas prontas]
    C --> D[Revisar entrega]
    D --> E[QA independente]
    E -->|FAIL| F{Correção dentro dos limites?}
    F -->|Sim| C
    F -->|Não| X[BLOCKED]
    E -->|BLOCKED| X
    E -->|PASS| G[Conferir evidência e marcar tarefas]
    G -->|Restam tarefas| C
    G -->|QA integrado e todas verificadas| H[Relatório final]
```

O Tech Lead segue o schema `spec-driven` e preserva os títulos estruturais e SHALL/MUST em inglês. O [índice dos ADRs](../adr/README.md) orienta a consulta. Um ADR Proposed ou sem status declarado exige confirmação antes de ser tratado como decisão aceita. Contradições, escolhas arquiteturais pendentes e validações obrigatórias indisponíveis interrompem a execução.

Cada atribuição identifica run, tarefa, fontes, contratos, arquivos, recursos, critérios e comandos. O developer devolve arquivos, decisões, resultados, riscos e próximos passos. QA devolve a matriz de requisitos, comandos, resultados e defeitos com severidade, passos de reprodução, esperado e observado. PASS exige evidência completa para o escopo. FAIL indica divergência demonstrada. BLOCKED indica validação obrigatória ausente. O Tech Lead aguarda os relatórios e usa follow-up na mesma thread para corrigir ou revalidar.

Para duas entregas simultâneas, confira dependências satisfeitas, contratos estáveis e arquivos e recursos disjuntos. Dois testes podem escrever no mesmo `dist/` porque os scripts chamam o build. Serialize esses comandos. Sem um commit inicial, use inventário e hashes dos arquivos locais, inclusive untracked. Se houver worktrees, confirme que a base contém todas as entradas necessárias e revise a integração antes de testar.

Cada tarefa admite três correções após a entrega inicial. A change admite cinco rodadas de QA, incluindo a integrada. A segunda ocorrência consecutiva da mesma falha sem avanço mensurável encerra a execução. Agrupe critérios relacionados em uma rodada. O baseline e a preparação isolada de fixtures sem veredito de entrega ficam fora do orçamento de QA.

## Testes e avaliações

Use Node 24 ou superior e os scripts de [package.json](../../package.json). Em Windows, use `npm.cmd`. Consulte o [guia de Evals](../../evals/README.md) para a matriz de casos e o protocolo manual.

- `npm.cmd run build` compila TypeScript. `npm.cmd run smoke` verifica HTTP e SQLite com transporte simulado.
- `npm.cmd run eval:seed` e `npm.cmd run eval:regression` verificam referências públicas e regressões. `npm.cmd run eval` inclui casos pendentes. Registre exit code e casos.
- Os scripts live dependem de autorização, credenciais e condições da change. Registre versão do modelo, amostra, critérios e variação. Para o Golden Dataset, siga o procedimento manual vigente. Mantenha limiares e dados de referência. Quando um gate obrigatório depender de julgamento humano, aguarde a evidência.

## Histórico e retomada

O [protocolo](../../.agents/skills/run-team/history.md) define o diretório ignorado pelo Git `.team/runs/<run-id>/`. Leia `plan.md`, `state.json`, os eventos posteriores ao checkpoint em `events.jsonl`, os relatórios de `developer-reports/` e `qa-reports/` e, quando disponível, `final-report.md`. Métricas desconhecidas usam null. Registre somente evidências sanitizadas.

Após uma interrupção, confira a atividade nativa, encerre qualquer conflito de coordenação e use `--resume`. A recuperação compara o registro com os arquivos e `tasks.md`. Uma intenção de correção já registrada consome orçamento mesmo que o resultado tenha se perdido. Se houver dúvida sobre uma escrita ativa, aguarde a confirmação antes de redistribuir o arquivo. A skill orienta a retomada por instruções e depende da disponibilidade do histórico local.

No CLI efêmero, a cópia do contexto da sessão principal pode falhar por ausência de transcript. Use um spawn independente com perfil explícito e atribuição completa. Para trabalho com retomada, prefira uma sessão persistente. Se a interface atual não expuser perfis customizados, abra uma nova sessão no projeto e repita o smoke-test. Em CLI não interativo, `codex exec --subagents --sandbox read-only '$run-team --smoke-test'` permite testar os perfis. Nesse caso, solicite os relatórios no chat e registre o histórico pelo chamador.

## Extensão

Crie um TOML em `.codex/agents/` com `name`, `description` e `developer_instructions`. Defina permissões mínimas, fontes, limites de escrita e formato de evidência. Atualize a skill para indicar quando usar o perfil, como alocar uma thread e como tratar o resultado. Valide o TOML e repita o smoke-test com uma inspeção isolada. Preserve a independência do QA e a autoridade do Tech Lead sobre os checkboxes.
