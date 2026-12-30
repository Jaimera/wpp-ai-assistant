# Decisões de arquitetura

Cada decisão recebe um MADR numerado em ordem de criação. O status **Proposed** indica uma proposta em discussão. A aceitação exige aprovação explícita do responsável pelo projeto. A confirmação do resumo da entrevista autoriza a redação do documento.

## Decisões registradas

| ADR | Status | Dependência em aberto |
|---|---|---|
| [0001 — Registro compartilhado de ofertas](0001-registro-compartilhado-de-ofertas.md) | Registro anterior sem status declarado | Definir a prova de entrega e a validade. Hoje a seleção ainda usa o histórico recebido no pedido. |
| [0002 — Centralizar as gravações da agenda do piloto](0002-centralizar-gravacoes-da-agenda.md) | Proposed | Validar a troca com os dois integrantes da equipe. Conferir a migração antes de habilitar o agente. |
| [0003 — Usar apenas a agenda própria no piloto](0003-usar-agenda-propria-no-piloto.md) | Proposed | Validar os cinco fluxos nos celulares da equipe. Reavaliar Google Calendar, notificações e uso offline após o piloto. |

## Questões em aberto

Cada linha identifica uma decisão candidata. Os números dos ADRs serão atribuídos após a entrevista. Os temas relacionados ao ADR 0001 serão incorporados ao registro existente quando tratarem da mesma decisão.

| Tema | Decisão pendente | Evidência ou cenário de verificação |
|---|---|---|
| Fronteiras de aplicação | **Em discussão.** Delimitar a responsabilidade dos módulos de agenda, conversa, mensageria e atendimento humano. | [AppModule](../../src/app.module.ts) concentra a composição. O worker está vazio. |
| Interface da equipe | Escolher a abordagem de frontend e o contrato HTTP para os fluxos móveis. | [ADR 0003](0003-usar-agenda-propria-no-piloto.md) define os critérios de validação. |
| Persistência | Escolher topologia de escrita, isolamento, migrações e recuperação do banco. | [SQLite](../../src/scheduling/adapters/sqlite/sqlite-booking-store.ts) serializa gravações no mesmo arquivo. Testar duas réplicas e restauração. |
| Agenda e serviços | Definir origem dos períodos, fuso, serviços, durações e antecedência mínima. | [Inspeção](../../src/scheduling/application/inspect-conversation.ts) usa horários locais de cenário e duração fixa ou desconhecida. |
| Oferta e entrega | Definir evidência de envio, identificação do destinatário e associação de Reply ao registro do ADR 0001. | Oferta gravada antes de falha de envio. Histórico adulterado ou aceite de outra conversa. |
| Bloqueios | Fixar limites por cliente, efeito da recusa, expiração e liberação em múltiplos dias. | [Validação com a equipe](../politicas-do-piloto.md) pendente. HOLD-03 a HOLD-05. |
| Aceite | Definir a vigência de opções anteriores, preferências condicionais e reação ambígua. | [Q13, Q47, Q49–Q51, Q84 e Q85](../../evals/README.md). |
| Política de encaixes | Definir prioridades, busca em outros dias e exceção de sábado. | Validar o horizonte de sete dias e os casos de sábado com a equipe. |
| Alteração de reserva | Definir autorização, cancelamento e remarcação com conflito. | Preservar a reserva original se a troca falhar. |
| Entrada do WhatsApp | Definir autenticação, deduplicação, ordenação e persistência antes do reconhecimento do webhook. | Reentrega, mensagens fora de ordem e reinício durante o debounce de cinco segundos. |
| Execução concorrente | Escolher serialização por conversa, limites de paralelismo, backpressure e recuperação de workers. | Dois processos atendem o mesmo cliente. Um perde a posse durante a interpretação. |
| Saída do WhatsApp | Definir entrega, idempotência, reconciliação de envio incerto e política de retry. | Queda após envio de “Agendado” antes do registro. O [replay HTTP](../../src/scheduling/application/book-conversation.ts) cobre a reserva. |
| Atendimento humano | Definir takeover, fila de pendências, alerta, retomada e autoridade da equipe. | Mensagem humana chega enquanto o agente prepara uma resposta. |
| Estado e memória | Definir sessão, retenção, contexto entre turnos e recuperação após inatividade. | Sessão de 48h, oferta de 24h e bloqueio inicial de 4h têm ciclos próprios. |
| Orquestração de IA | Escolher workflow, contratos de interpretação, versionamento e limites de autonomia. | [Interpretação](../../src/scheduling/adapters/openai/extract-slot-exclusions.ts) e [redação](../../src/scheduling/adapters/openai/choose-conversation-reply.ts) usam chamadas distintas. |
| Guardrails | Definir liberdade da persona, verificação de fatos e fallback por etapa. | [Redação](../../src/scheduling/application/draft-conversation.ts) escolhe entre opções aprovadas. Testar horário inventado e confirmação prematura. |
| Conhecimento e retrieval | Delimitar configuração estruturada, exemplos de persona e critérios para adotar RAG. | Política alterada pela equipe e fontes contraditórias. |
| Ferramentas e permissões | Definir ações permitidas, autorização por identidade e isolamento de operações locais. | [Rotas locais](../../src/app.module.ts) e futura exposição de webhooks. Testar tentativa de reservar em nome de terceiro. |
| Segurança e privacidade | Definir proteção de segredos, dados pessoais, acesso, retenção e publicação de exemplos. | Revisar Golden Dataset, traces externos e repositório público. |
| Observabilidade | Escolher correlação, redaction, métricas, alertas e orçamento de tracing. | [Tracing dos Evals](../../evals/evaluators/conversation-tracing.ts) é opt-in. Medir latência, tokens, custo e falhas por etapa. |
| Evals e releases | Definir autoridade dos datasets, gates de regressão e critérios de aprovação de mudanças de modelo. | [Casos pendentes](../../evals/README.md) e regressões críticas de reserva. |
| Resiliência | Definir SLOs, timeouts, retries, escalonamento e recuperação de indisponibilidade externa. | Interpretação indisponível, fila acumulada e falha da agenda. |
| Infraestrutura | Definir topologia na DigitalOcean, rede, volumes, backups e capacidade do piloto. | Docker Compose com frontend, backend e banco separados. Validar perda do host e recuperação. |
| Deploy e rollback | Definir compatibilidade de versões, migrações, reversão e interrupção segura do agente. | Worker antigo processa evento novo durante rollback. |
| Custos | Definir limites de gasto, volume esperado e comportamento ao atingir o orçamento. | Custo por conversa e por reserva, incluindo retries, infraestrutura e suporte humano. |
