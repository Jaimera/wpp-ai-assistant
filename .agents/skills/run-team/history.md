# Registro e recuperação

O Tech Lead é o único escritor. Use .team/runs/<run-id>/ com UTC no formato YYYYMMDDTHHmmssZ e um UUID. Crie o diretório sem sobrescrever outro, com developer-reports/ e qa-reports/. Não siga links para fora do projeto. Em plan-only, qa-only e smoke-test use a mesma estrutura. Use null para valores desconhecidos. Não persista credenciais, dados pessoais, prompts, dumps de ambiente, diffs, traces ou saídas brutas. Registre somente evidência sanitizada.

- plan.md contém objetivo, fontes, baseline, tarefas, dependências, ownership, matriz de critérios e riscos. Registre revisões com data e motivo.
- state.json contém o último checkpoint. Grave em arquivo temporário no mesmo diretório e substitua atomicamente. Use JSON válido, com os campos abaixo.
- events.jsonl é append-only, uma linha JSON por evento com seq, timestamp UTC, run_id, type, task_ids, agent_id e dados necessários para reconciliar a transição. Registre intenção antes de cada efeito externo, resultado após o efeito, depois atualize state.json com o last_seq. Inclua atribuição, spawn, relatório, revisão, correção, QA, intervenção, mudança de checkbox e encerramento.
- developer-reports/ e qa-reports/ recebem um Markdown por entrega, nomeado pelo seq e ID da tarefa. Inclua ID real do agente, perfil, tempos, escopo e campos do relatório do TOML. Preserve versões anteriores.
- final-report.md contém veredito, escopo verificado, tarefas e checkboxes, evidências, regressões, defeitos, pendências, contadores, duração, custo e próximos passos. Em interrupção, registre o último ponto seguro e a condição de retomada.

```json
{
  "run_id": null, "change": null, "mode": null, "status": "RUNNING",
  "started_at": null, "updated_at": null, "duration_ms": null, "last_seq": 0,
  "phase": "planning", "next_action": null, "developer_limit": 1,
  "agents": [], "assignments": [], "inputs": {}, "baseline": {},
  "retries_by_task": {}, "repeated_failures": {}, "qa_cycles": 0,
  "defect_count": null, "reports": [], "test_results": [], "evaluation_results": [],
  "tokens": null, "estimated_cost": null, "currency": null, "human_interventions": []
}
```

Registre IDs e status dos agentes, tarefas, ownership, recursos, horários, hashes e referências de evidência. Inclua a assinatura e contagem de falhas e o progresso observado. Registre custo somente com consumo e preço conhecidos. Use status PLANNED, PASS, FAIL, BLOCKED ou COMPLETED conforme o modo.

## Recuperação

1. Após compactação ou --resume, leia a skill, o plano, o checkpoint, os eventos posteriores e os relatórios. Se houver vários runs elegíveis, peça o ID. Retome apenas um run interrompido ou bloqueado cuja causa foi resolvida. Confirme que existe um único coordenador e que os limites continuam disponíveis.
2. Releia as fontes e tasks.md. Reconcilie checks, inventário, hashes, agentes vivos e efeitos pendentes. Nunca repita uma operação incerta. Consulte a thread nativa e aguarde o agente ativo. Se não puder confirmar que um writer parou, bloqueie. Se a thread terminou e está inacessível, revise o estado real antes de substituir o agente.
3. Reconcilie contadores com intenções já registradas. Uma intenção de correção ou QA sem resultado consome o orçamento. Se o checkbox já foi escrito, confira a evidência e registre a conclusão sem repetir a escrita. Se estiver aberto, revalide antes de marcar. Mudanças nos critérios, contratos ou arquivos invalidam evidências afetadas. Bloqueie se não for possível estabelecer autoria, validar o histórico ou recuperar o estado com segurança.
4. Registre a retomada e prossiga da próxima ação segura. Nunca restaure o workspace a partir do histórico.
