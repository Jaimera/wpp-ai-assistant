# Assistente de agendamento para WhatsApp

Protótipo local em TypeScript, NestJS e SQLite para agendar atendimentos em uma barbearia. A API recebe uma conversa, uma data e horários candidatos. O modelo interpreta o pedido e o backend decide quais vagas oferecer. A confirmação só sai depois que o SQLite grava a reserva.

## Como testar

Com Node.js 24 ou superior e npm, execute os três comandos na raiz do repositório.

```bash
npm ci
npm run eval:seed
npm run eval:regression
```

`npm ci` instala as versões do lockfile. Os dois scripts de avaliação compilam o projeto e executam exemplos sintéticos com interpretação simulada. Eles dispensam `.env`, credenciais, banco prévio e chamadas externas.

| Comando | O que verifica | Resultado esperado |
| --- | --- | --- |
| `npm run eval:seed` | Restrições de horário, duração do serviço, escolha entre opções e ordenação das vagas. | 24 testes aprovados |
| `npm run eval:regression` | Aceite, conflitos de reserva, bloqueios e confirmação após o commit. Inclui quatro cenários SQL em memória. | 19 testes aprovados |

Uma divergência encerra o comando com código diferente de zero. O [guia de Evals](evals/README.md) detalha os casos e os modos de avaliação com modelo real.

## Demonstração HTTP

Execute `npm run smoke` para testar duas instâncias locais com transporte da OpenAI simulado e um arquivo SQLite temporário compartilhado.

Um dos cenários interrompe a conexão depois que a primeira instância grava a reserva. A segunda recebe o mesmo pedido, recupera o recibo e confirma que existe uma única reserva. [Teste de recuperação após perda da resposta](src/smoke/app.smoke.ts)

## Execução HTTP

Execute `npm start` e consulte `http://127.0.0.1:3000/`. Para testar as rotas de agendamento, copie [.env.example](.env.example) para `.env`, configure a chave e um modelo disponível na sua conta e reinicie. Use apenas exemplos sintéticos. Os arquivos em [requests](requests/) usam a porta padrão.

| Rota | Comportamento |
| --- | --- |
| `GET /` | Verifica a inicialização sem serviço externo. |
| `POST /local/evals/slot-exclusion` | Interpreta restrições e escolhe opções. Com data e identificador de cliente, pode gravar bloqueios. |
| `POST /local/bookings` | Revalida o intervalo na escrita. Repetir o mesmo pedido recupera o recibo. Reutilizar o identificador com outro pedido gera conflito. |

| Variável | Uso |
| --- | --- |
| `PORT` | Porta local, padrão 3000. |
| `BOOKINGS_DB_PATH` | Arquivo SQLite, padrão `.data/bookings.sqlite`. Mantenha o banco fora do Git. |
| `BOOKING_HOLD_HOURS` | Duração positiva dos bloqueios, padrão 4 horas. |
| `OPENAI_API_KEY` | Necessária para interpretação real e Evals live. |
| `OPENAI_MODEL` | Modelo da Responses API com suporte a Structured Outputs. Confirme o acesso antes de usar o valor de exemplo. |
| `LLM_CONVERSATION_ENABLED` | Ativa a seleção de uma resposta aprovada na rota de Eval quando definida como `true`. Padrão `false`. |
| `LANGSMITH_API_KEY`, `LANGSMITH_AGENT_ID` | Chave e identificador para tracing sintético opcional. O agente padrão é `wpp-ai-assistant`. |
| `LANGSMITH_AGENT_ENVIRONMENT` | Use `local` no cadastro do agente. O código fixa esse ambiente ao criar o endereço da trace. |
| `LANGSMITH_ENDPOINT`, `LANGSMITH_WORKSPACE_ID` | Configuração opcional do SDK para a região e o workspace. |

Os scripts `smoke:live`, `eval:offers:live`, `eval:conversation:live` e `eval:openai` fazem chamadas reais à OpenAI. `eval:conversation:trace` também envia entradas, respostas e decisões sintéticas ao LangSmith. Consulte o [protocolo de avaliação](evals/README.md) antes de executar esses modos.

## Garantias e limites

O modelo interpreta a linguagem natural. O domínio aplica restrições, duração e prioridade de encaixe. A redação opcional escolhe uma variante aprovada. O SQLite usa `BEGIN IMMEDIATE` para serializar a verificação e a escrita no mesmo arquivo. A chamada ao modelo ocorre fora da transação.

O histórico e os identificadores vêm do pedido local. As rotas pressupõem um ambiente de teste confiável. A integração com WhatsApp, a autenticação, a prova de entrega, a retomada após intervenção humana e a operação em produção dependem de trabalho futuro.

Os oito [casos de aceite pendentes](evals/datasets/edge-cases/offer-acceptance-cases.ts) aparecem como `todo` em `npm run eval` e `npm run eval:offers`. Esses comandos podem retornar sucesso mesmo com divergências nesses casos. A regressão executa os casos validados e falha se algum deles divergir.

## Documentação

- [Glossário](GLOSSARY.md) e [políticas em validação](docs/politicas-do-piloto.md).
- [ADRs](docs/adr/README.md) e [estratégia de tecnologia](docs/architecture/technology-strategy.md). O ADR 0001 tem status em aberto. Os ADRs 0002 e 0003 são propostas.
- [Planejamento](docs/planning/README.md) e [rastreabilidade](docs/planning/03-rastreabilidade.md).
- [OpenSpec](openspec/changes/revisar-publicacao-do-portfolio/proposal.md) com tarefas abertas para a revisão de publicação.
- [Fluxo de engenharia](docs/engineering/multi-agent-team.md) com os perfis Codex e a skill `run-team`.
