---
status: proposed
date: 2026-12-30
decision-makers: "Responsável pelo projeto"
consulted: "Equipe do piloto, com validação operacional pendente"
---

# Centralizar as gravações da agenda do piloto

## Context and Problem Statement

O agente pode confirmar uma vaga enquanto a equipe registra outra pessoa no sistema atual. A transação do SQLite protege apenas as operações que chegam ao mesmo banco. Uma cópia assíncrona pode revelar o conflito depois de duas confirmações.

O [ADR 0001](0001-registro-compartilhado-de-ofertas.md) trata da evidência de uma oferta. Mesmo com uma oferta legítima, a reserva depende da disponibilidade no momento da gravação. O [HOLD-05](../../evals/README.md) considera crítica a existência de uma reserva de terceiro durante um bloqueio vigente.

## Scope

Piloto de um profissional. A equipe e o agente consultam a mesma agenda e usam o mesmo serviço para criar, remarcar e cancelar reservas. A equipe visualiza os bloqueios ativos. A sincronização externa, a escolha da topologia do banco e a política detalhada de remarcação ficam em decisões próprias.

## Decision Drivers

- Impedir sobreposição entre compromissos da equipe e do agente.
- Preservar a autonomia da equipe para editar a agenda.
- Permitir confirmação automática somente após a gravação definitiva.
- Viabilizar uma transição manual com conferência conjunta de todas as reservas futuras.

## Alternatives Considered

1. **Confirmação manual no sistema atual.** A equipe recebe a preferência e conclui o agendamento. O custo inicial é baixo e a rotina permanece familiar. A espera e o trabalho manual crescem com o volume. A opção limita a automação do piloto.
2. **Serviço compartilhado com interface mínima.** O mesmo serviço aplica as regras de disponibilidade a todos os escritores. Exige construir e manter a interface, treinar a equipe e retirar o sistema antigo do fluxo de gravação.
3. **Calendário externo como autoridade de escrita.** A equipe poderia usar a interface do fornecedor. A API e a interface precisariam garantir exclusão por intervalo e respeitar bloqueios. Essa capacidade ainda precisa ser demonstrada. Timeouts e resultados incertos exigiriam reconciliação com o fornecedor.

## Decision Outcome

Propor a opção 2. Um único serviço de agenda permite verificar conflitos e gravar a decisão na mesma transação. A ativação depende da concordância dos dois integrantes da equipe e da conferência da migração. A aprovação deste ADR, por si só, não libera o agente.

## Consequences

- A equipe terá uma visão dos compromissos e bloqueios usados pelo agente. A interface mínima requer autenticação e suporte operacional.
- A agenda passa a ser uma dependência crítica para a equipe. A indisponibilidade interrompe novas confirmações.
- A migração demanda uma janela sem alterações no sistema antigo. O responsável pelo projeto e a equipe precisam reservar tempo para a conferência.

## Guardrails

- A interface e o agente usam a mesma regra de conflito. O serviço resolve a identidade do cliente e a autorização da equipe antes de gravar.
- A verificação de sobreposição e a escrita ocorrem na mesma transação. Uma remarcação rejeitada preserva a reserva original.
- Uma reserva de terceiro que conflita com um bloqueio vigente é rejeitada. Se a divergência já existir na agenda, aplicar HOLD-05.
- O agente só comunica “Agendado” após o commit ou a recuperação de uma reserva já confirmada pelo mesmo pedido.

## Failure Modes

| Falha | Resposta |
|---|---|
| Duas tentativas simultâneas para o mesmo intervalo | Serializar a decisão de escrita. Rejeitar a tentativa conflitante e preservar o compromisso vencedor. |
| Reserva omitida na migração | Manter a automação desativada até comparar os registros individualmente e corrigir a diferença. |
| Gravação no sistema antigo após a troca | Suspender confirmações, comparar as agendas e resolver divergências com a equipe antes de retomar. |
| Reserva de terceiro coexistindo com bloqueio ativo | Aplicar HOLD-05. Pausar em silêncio, abrir pendência com os identificadores envolvidos e bloquear o piloto até investigar. |

## Fallback Strategy

Se o serviço estiver indisponível, suspender confirmações e encaminhar os pedidos à equipe como pendentes. Se o canal de encaminhamento também falhar, a equipe deve conferir os pedidos recebidos no WhatsApp antes de retomar. Verificar o resultado de operações incertas antes de repetir uma gravação. A retomada exige uma agenda reconciliada.

## Implementation Plan

Plano futuro condicionado à aprovação explícita.

1. Em [booking-store.ts](../../src/scheduling/application/booking-store.ts), definir as operações compartilhadas de consulta, reserva, alteração e cancelamento. Manter a autorização e as regras de conflito no backend.
2. Em [book-conversation.ts](../../src/scheduling/application/book-conversation.ts) e no novo adaptador da equipe em `src/scheduling/adapters/http/`, encaminhar as mutações ao mesmo serviço. Compor os adaptadores em [app.module.ts](../../src/app.module.ts). A interface da equipe acessa o serviço por HTTP, sem acesso direto ao banco.
3. No [adaptador SQLite](../../src/scheduling/adapters/sqlite/sqlite-booking-store.ts), preservar a verificação sob `BEGIN IMMEDIATE` enquanto esse banco for utilizado. Manter a transação curta e livre de chamadas externas. A escolha de banco e de dependências da interface fica para os respectivos ADRs.
4. Usar o controle de ativação do piloto para manter confirmações automáticas desabilitadas durante a transição. A configuração de bloqueio continua em `BOOKING_HOLD_HOURS`. O prazo inicial de quatro horas ainda depende de [validação com a equipe](../politicas-do-piloto.md).
5. Com os dois integrantes da equipe, interromper as gravações antigas, listar todos os compromissos futuros e cadastrá-los manualmente pela interface. Conferir cliente, data, início e término de cada reserva nas duas agendas. Verificar também se há registros extras ou duplicados. Registrar a concordância dos dois antes de habilitar o agente.
6. Ampliar [o smoke HTTP](../../src/smoke/app.smoke.ts) e [os Evals de bloqueio](../../evals/evaluators/slot-holds.eval.ts) para cobrir os dois caminhos de escrita e a recuperação de falhas.

### Verification

- [ ] Os dois integrantes da equipe confirmaram a troca. Todas as reservas futuras foram conferidas, com zero divergências e nenhuma gravação posterior no sistema antigo.
- [ ] Em `npm.cmd run smoke`, a equipe e o agente disputam o mesmo intervalo livre. Há exatamente uma reserva e o perdedor não recebe confirmação.
- [ ] A equipe vê o bloqueio ativo e uma tentativa de reservar para terceiro é rejeitada. Em `npm.cmd run eval:holds`, a injeção de uma divergência realista aciona HOLD-05.
- [ ] Uma remarcação conflitante mantém a reserva original. Um cancelamento concluído libera o intervalo para nova consulta.
- [ ] Com o serviço indisponível, nenhuma tentativa gera “Agendado”. Após a recuperação, a equipe consegue identificar os pedidos pendentes.
- [ ] A revisão dos adaptadores confirma que ambos usam o mesmo serviço e que a interface não acessa o banco diretamente.

## Revisit Criteria

Reabrir a decisão se a equipe precisar continuar escrevendo no sistema anterior, se a interface mínima impedir a rotina da barbearia ou se um fornecedor demonstrar exclusão de intervalos entre a API e a interface humana, incluindo bloqueios ativos.
