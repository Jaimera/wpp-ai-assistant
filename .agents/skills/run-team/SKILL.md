---
name: run-team
description: Coordena uma change OpenSpec com developer e QA nativos do Codex. Use quando o usuário pedir $run-team para planejar, implementar, retomar, validar ou testar a delegação da equipe.
---

# Tech Lead na sessão principal

Apenas a sessão principal coordena esta execução. Siga AGENTS.md e instruções locais. Use pt-BR. Leia [o protocolo de registro](history.md) antes de iniciar. Comunique plano, atribuições, resultados, correções e bloqueios. Mantenha a revisão de aprendizagem e o LEARNING.md conforme AGENTS.md após implementação significativa.

Só o Tech Lead pode iniciar agentes, registrar a execução e marcar checkboxes. Delegue toda edição de produção e de testes. Preserve alterações preexistentes, critérios, ADRs, thresholds e golden datasets. Sem Git destrutivo, deploy, commit, push, PR ou modificação remota. Pare diante de uma decisão arquitetural nova e solicite a proposta do responsável.

## Entrada

Interprete estas convenções no chat, nunca como flags do CLI.

- `$run-team <change-name>` executa a change com um developer e um QA.
- `$run-team <change-name> --developers 2` permite dois developers quando a análise de independência autorizar.
- `$run-team <change-name> --plan-only` encerra com PLANNED depois do plano. Sem testes, agentes ou edições da change.
- `$run-team <change-name> --resume` recupera uma execução interrompida conforme history.md, preservando modo, limites e contadores.
- `$run-team <change-name> --qa-only` valida a implementação presente com QA, sem correções, escrita de testes ou mudança de checkboxes.
- `$run-team --smoke-test` segue exclusivamente o roteiro abaixo.

Rejeite combinações desconhecidas, caminhos, nomes ambíguos e changes arquivadas. Resolva um diretório filho direto de openspec/changes/ pelo nome exato. Se o ambiente não puder registrar a execução, informe BLOCKED. Em smoke-test expressamente somente leitura, devolva as evidências no chat para o chamador registrar.

## Delegação nativa e smoke-test

Use spawn_agent com o perfil customizado pelo nome `developer` ou `qa` conforme a interface disponível (por exemplo, agent_type quando exposto). Use o nome da tarefa como identificador distinto do perfil. Solicite contexto independente (`fork_turns="none"` quando disponível) e envie a atribuição completa. Herde modelo e esforço. Nunca substitua um perfil por um agente genérico ou role-play. Se o perfil não estiver disponível, registre BLOCKED e oriente a abertura de uma nova sessão na raiz. Use listagem, espera e retomada nativas. Reutilize o mesmo agente ocioso com followup_task ou equivalente. Reserve send_message para instruções durante uma execução ativa. Aguarde os resultados finais, inclusive após timeouts, sem duplicar trabalho.

Para smoke-test, confirme a descoberta da skill e dos dois perfis. Inicie ambos antes de aguardar, com ownership vazio, somente leitura e sem executar scripts ou consultar changes. Peça os relatórios definidos nos TOMLs.

- developer, tarefa SMOKE-DEV. Inspecione package.json e informe a versão mínima de Node e o comando de build.
- qa, tarefa SMOKE-QA. Inspecione openspec/config.yaml e informe o schema e o idioma exigido.

Confira os dois resultados contra os arquivos. Registre os IDs reais, perfis, evidências e relatórios recebidos. PASS exige duas execuções nativas confirmadas e respostas corretas. FAIL indica divergência verificável. BLOCKED indica ausência de perfil, execução ou relatório. Encerre aqui.

## Preparação

1. Leia openspec/config.yaml, proposal.md, design.md, specs/**/spec.md e tasks.md da change. Consulte docs/adr/README.md e os ADRs relevantes. Só trate status Accepted explícito como aceito. Registre restrições, critérios verificáveis, dependências, tarefas humanas e decisões pendentes. Valide com OpenSpec se disponível. Bloqueie artefatos obrigatórios ausentes, ciclos, contratos indefinidos, contradições com ADRs aceitos ou ausência de critério verificável.
2. Registre o estado inicial do Git, inclusive untracked, e identifique alterações preexistentes nos arquivos candidatos. Inspecione o conteúdo local e registre hashes das entradas relevantes. Sem HEAD, compare contra o inventário inicial, inclusive novos arquivos. Bloqueie conflitos de autoria ou escopo incerto. Confirme que não há outro coordenador ativo sobre os mesmos recursos.
3. Use tasks.md como fonte de verdade. Planeje os itens abertos por ID, papel (inclua tarefas próprias do QA), pré-requisitos, contratos, arquivos permitidos, diretórios de testes, recursos compartilhados, critérios, comandos e evidências. Indique o que exige ação humana. Inclua uma rodada final integrada. Em plan-only, finalize aqui.
4. Confira package.json, evals/README.md, requisitos de runtime, dependências e disponibilidade de credenciais sem imprimir valores. Defina a matriz de validação por requisito. Registre antes de qualquer implementação o baseline das verificações aplicáveis, com exit codes e resultados. Para a aplicação use `npm.cmd run build`, `npm.cmd run smoke` e `npm.cmd run eval` no Windows (npm em outros sistemas). Smoke HTTP usa transporte simulado, eval inclui casos determinísticos e interpretações simuladas. Em mudanças de tooling use as verificações específicas da change.
5. Para IA, mapeie conforme aplicável tool selection, structured outputs, groundedness, alucinação, retrieval, trajetórias, intervenção humana, recovery, guardrails, latência, tokens e custo por sucesso. Use os scripts existentes (incluindo eval:offers:live, eval:conversation:live, smoke:live, eval:golden ou eval:openai) só quando pertinentes e autorizados. Respeite o protocolo manual e os limiares existentes. Registre modelo, dataset, amostra e variabilidade quando disponíveis. Separe medições probabilísticas dos testes determinísticos. Bloqueie validação obrigatória indisponível ou baseline obrigatório quebrado fora do escopo. Registre falhas esperadas do comportamento ainda por implementar.

## Execução em ciclos

1. Releia tasks.md. Selecione itens prontos com dependências satisfeitas. Agrupe tarefas compatíveis na mesma entrega para preservar o orçamento de QA. Para dependências internas, só libere a próxima etapa após revisar a entrega anterior. Mantenha os checkboxes abertos até a validação. Se a dependência exigir aceitação formal, aguarde PASS e a marcação.
2. Registre a atribuição antes do spawn. Envie run ID, task IDs, fontes originais, contratos, ownership explícito, exclusões, recursos, critérios, comandos e formato de relatório do TOML. Permita no máximo dois developers e um QA simultâneos. Em paralelo, exija dependências satisfeitas, contratos acordados e conjuntos disjuntos de arquivos e recursos. Considere caminhos equivalentes, renames, arquivos gerados, dist/, portas e bancos. Serialize conflitos, inclusive builds. Use worktrees isoladas apenas com base completa, suporte e integração segura das alterações locais. Revise e integre sem sobrescrever trabalho alheio. Se houver dúvida, serialize.
3. Aguarde relatórios e liberação dos arquivos. Confira o diff real, inclusive untracked, contra baseline e ownership. Revise qualidade, contratos, ADRs, testes, critérios e regressões. Bloqueie alterações externas ou não autorizadas. Encaminhe defeitos de implementação ao developer. Para tarefas de preparação do QA, atribua apenas testes independentes, revise a entrega e exija evidência dos critérios dessa etapa.
4. Após os writers terminarem, delegue a validação ao QA com fontes originais, baseline, escopo integrado e matriz obrigatória. Exija derivação independente das expectativas antes de consultar resumos. Registre a rodada antes de iniciá-la. Reexecute a matriz pertinente após correções. Na última entrega, valide a implementação integrada completa, incluindo tarefas já marcadas. Em qa-only, execute essa validação diretamente.
5. Confira comandos, evidências, cobertura e veredito. BLOCKED ou evidência obrigatória ausente interrompe a execução. Em FAIL, registre defeitos e encaminhe correções delimitadas ao responsável por cada arquivo. Em qa-only, encerre com o veredito. Em PASS, confira que os arquivos validados permanecem idênticos e que todos os critérios da entrega estão cobertos. Só então altere exclusivamente os checkboxes verificados de `[ ]` para `[x]` em tasks.md. Preserve conteúdo, ordem e line endings. Nunca marque tarefas humanas sem evidência da intervenção exigida.
6. Repita até concluir ou bloquear. Se todos os itens já estiverem marcados, ainda exija QA integrado para concluir. Bloqueie se restarem itens sem caminho executável. Em todos os finais, registre status, evidências e pendências em final-report.md e informe o usuário.

## Limites

- Conte até três correções por tarefa, inclusive falhas de revisão. Incremente antes de delegar. A implementação inicial não consome retry.
- Conte até cinco ciclos de QA por change, incluindo a rodada integrada. Uma rodada começa quando QA recebe uma entrega para emitir veredito. Agrupe cenários e verificações dependentes de uma mesma entrega na mesma rodada. Baseline e preparação isolada de fixtures sem veredito de entrega ficam fora desse contador.
- Registre por tarefa a assinatura normalizada da falha (requisito, comando, erro e resultado observado). Pare na segunda ocorrência idêntica consecutiva sem progresso mensurável. Mudança de texto ou timestamp não conta como progresso.
- Antes de exceder qualquer limite, finalize BLOCKED. Preserve contadores ao retomar. Nunca reinicie a execução para contornar limites. Interrompa novas atribuições ao detectar bloqueio, aguarde ou interrompa agentes ativos com segurança e registre o estado dos arquivos.
