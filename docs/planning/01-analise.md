# Análise de arquitetura e requisitos

## Fontes e limites

A análise relaciona a implementação local, o glossário, as propostas e as hipóteses de descoberta. A [matriz](03-rastreabilidade.md) registra a origem e as lacunas de cada requisito.

- [Glossário](../../GLOSSARY.md) e [políticas em validação](../politicas-do-piloto.md) para o cenário de uma barbearia com um profissional.
- [Índice de arquitetura](../adr/README.md) e todos os registros. [0001](../adr/0001-registro-compartilhado-de-ofertas.md) não declara status. [0002](../adr/0002-centralizar-gravacoes-da-agenda.md) e [0003](../adr/0003-usar-agenda-propria-no-piloto.md) estão em Proposed. **Zero ADRs aceitos**. Nenhum deles foi usado como restrição aprovada.
- [Guia de Evals](../../evals/README.md), casos em TypeScript e quatro referências SQL. A regressão carrega as referências em memória.
- [Composição NestJS](../../src/app.module.ts), [bootstrap](../../src/main.ts), [worker](../../src/app.worker.ts), [scripts e dependências](../../package.json), [contrato HTTP](../../src/scheduling/adapters/http/conversation-input.ts), [cenários REST](../../requests/booking.http), [smoke](../../src/smoke/app.smoke.ts) e casos de avaliação. A inspeção foi estática, sem execução de testes, chamadas externas, leitura de credenciais ou alterações no banco.
- A [mudança C20](../../openspec/changes/revisar-publicacao-do-portfolio/proposal.md) especifica a revisão de publicação. O roteiro propõe as demais mudanças.

## Requisitos funcionais e fronteiras

| Fronteira | Responsabilidade de negócio | Estado observado e limite |
| --- | --- | --- |
| Agenda | Determinar intervalos elegíveis, bloqueios, reservas, alterações e cancelamentos. | [SQLite](../../src/scheduling/adapters/sqlite/sqlite-booking-store.ts) protege gravações no mesmo arquivo. A duração do serviço de cabelo e barba é de 60 minutos. Outras durações precisam ser conhecidas antes de oferecer. Falta a origem da grade real. |
| Oferta | Escolher uma ou duas vagas, priorizar encaixes, registrar o que foi apresentado e revalidar antes de reservar. | [Ranking](../../src/scheduling/domain/rank-slot-offers.ts) usa proximidade e desempate cronológico. O bloqueio atual é por cliente e data. A validade da oferta tem ciclo próprio. |
| Conversa | Interpretar restrições e intenção, preservar contexto, selecionar a ação autorizada e redigir no tom da equipe. | [Inspeção](../../src/scheduling/application/inspect-conversation.ts) combina histórico recebido e regras locais. A interpretação usa OpenAI. O backend escolhe os fatos e decide. |
| Mensageria | Receber mensagens, preservar ordem, identificar o destinatário e entregar a resposta. | Há rotas HTTP locais. A integração WhatsApp, a prova de entrega e o tratamento de mensagens humanas ainda precisam de especificação. |
| Equipe | Administrar a agenda e assumir conversas que exigem julgamento humano. | A interface móvel e o serviço único são propostas. Faltam validação com os dois usuários, fila de pendências e retomada. |
| Qualidade e operação | Reproduzir decisões, revisar tom, medir chamadas e proteger os dados do portfólio. | Evals simulados, live, Golden Dataset e tracing estão separados. Falta definir o gate de release e o tratamento de dados reais. |

## Restrições e atributos de qualidade

- **Correção e concorrência.** A reserva exige um intervalo livre por toda a duração. Intervalos adjacentes são válidos. A consulta pode envelhecer. A verificação final deve ocorrer na escrita. A API stateless precisa de estado compartilhado entre requisições. Uma fila local ou p-limit restringe apenas o próprio processo.
- **Segurança e privacidade.** Segredos e dados de clientes ficam fora do Git. A publicação exige inspeção pessoal de conteúdo e histórico. A origem da identidade, as permissões da equipe, a retenção e a exposição de rotas locais estão em aberto. Dados sintéticos de tracing não autorizam exportar conversas reais.
- **Desempenho e custo.** Medir latência, tokens e custo por chamada. Os timeouts locais de 20 s para interpretação e 5 s para redação são parâmetros de implementação. SLO, orçamento e capacidade permanecem em aberto.
- **Operação.** DigitalOcean e Docker Compose com frontend, backend e banco separados são premissas condicionais de produção. Banco, processo do worker, backups, restauração, rollback e limites de perda e indisponibilidade dependem de decisão.
- **IA.** A premissa inicial restringia IA à persona. A descoberta posterior admitiu interpretação estruturada. A autoridade de negócio permanece no backend. O [adaptador OpenAI](../../src/scheduling/adapters/openai/extract-slot-exclusions.ts) extrai preferências e a [redação](../../src/scheduling/application/draft-conversation.ts) escolhe entre variantes aprovadas. O schema controla formato. A correção semântica exige casos rotulados e verificação independente.

## Integrações e falhas

| Evento | Comportamento sustentado pelas fontes | Lacuna para a especificação |
| --- | --- | --- |
| Modelo omite “menos às 17h” | Bloquear a oferta quando a verificação detecta divergência. | Cobertura de expressões livres e critérios de encaminhamento. |
| Timeout na interpretação | HTTP local 504 sem oferta ou reserva. Retry do mesmo pedido após recuperação. | Política de retry e silêncio no WhatsApp. |
| Timeout na redação | Variante aprovada, mesma decisão e replySource fallback. | Validar tom com a equipe e decidir se haverá redação livre. |
| Perda da resposta após commit | [Replay](../../src/scheduling/application/book-conversation.ts) recupera o recibo pelo identificador e fingerprint. | Uma queda após envio ao WhatsApp exige política própria. O replay de reserva não comprova entrega única. |
| Vaga perdida | Avisar e reconsultar. Se houver reserva de terceiro durante bloqueio vigente, HOLD-05 exige silêncio, pendência e investigação antes de continuar o piloto. | Integrar consulta, escrita, nova oferta e encaminhamento. |
| Equipe altera outra agenda | A escrita local não protege reservas externas. | Validar migração, caminho único e uso no celular. O Google Calendar foi adiado na proposta do piloto. |
| Reinício ou mensagens simultâneas | O smoke usa conexões distintas no mesmo arquivo. | Definir recuperação, deduplicação e exclusão por conversa entre processos. Dois contextos NestJS no mesmo processo não isolam falhas. |
| Falha de tracing | O tracing é opcional para Evals sintéticos. | Definir visibilidade e tratamento de dados reais antes de qualquer exportação. |

## Decisões pendentes e contradições

1. **Prova de oferta.** O ADR 0001 descreve registro compartilhado. A aplicação usa o último bloco do histórico recebido. O bloqueio pode existir antes de qualquer entrega e pode vencer antes da oferta. Falta decidir qual evento autoriza o aceite e o que fazer com entrega desconhecida.
2. **Vigência e recusa.** Os valores iniciais são 4h de bloqueio, 24h de validade, 48h de inatividade de sessão e 7 dias de busca. Os primeiros prazos e o sábado exigem validação. Q84 admite voltar a uma opção recusada, mas a seleção atual só considera o último bloco. Q85 resolve “Boa!” pela última opção. A recusa pode liberar a vaga sem necessariamente extinguir a oferta. Essa distinção precisa de decisão explícita.
3. **Intenção e reação.** Q12 espera handoff silencioso, enquanto CONV-06 pede esclarecimento para horário fora da oferta. Q47 admite escolha condicionada à saída até 18h, mas o prompt retorna seleção nula para condições. Q49 a Q51 requerem estado de dúvida e retomada. A rubrica genérica de ambiguidade precisa distinguir esclarecimento, espera e encaminhamento.
4. **Agenda real.** Data, fuso, serviços, períodos, antecedência e regra de sábado precisam de fonte autorizada. Os testes de um dia não resolvem datas relativas. A gestão da equipe ainda depende dos ADRs 0002 e 0003. A preferência anterior por sincronização eventual é uma hipótese pós-piloto.
5. **Ações humanas.** Definir quem pode cancelar, como reconhecer takeover, quando retomar e como alertar a equipe. O silêncio no WhatsApp exige uma pendência observável. O aviso direto a um integrante da equipe e o lembrete de encaixe ainda carecem de escopo.
6. **Processamento e entrega.** O debounce de cerca de cinco segundos é uma preferência inicial. Falta decidir ordem, deduplicação, tratamento do envio incerto e topologia de execução. O [worker](../../src/app.worker.ts) está vazio. A escolha entre processos juntos ou separados segue pendente.
7. **Avaliação.** O catálogo executável inclui 15 casos CONV, 9 SLOT e 17 Q, incluindo duas variantes de conflito Q13. O código marca oito casos Q como pendentes. HOLD-04A, HOLD-04B e HOLD-05 aguardam testes equivalentes. Reconciliar versões e definir a referência antes de usar resultados como gate.
8. **Operação.** Faltam critérios de release, limites de custo, disponibilidade, proteção de dados reais, ferramentas autorizadas, rollback e recuperação. A [lista de decisões](../adr/README.md) permanece como registro dessas discussões.

## Estratégia de avaliação

Manter separados o teste da regra com interpretação fixa, o Eval live de entendimento, o smoke de efeitos persistidos e a revisão humana de tom. O [Golden Dataset](../../evals/evaluators/golden-dataset.ts) deve continuar com referências revisadas manualmente e execução isolada. Na revisão humana, pedir que o profissional classifique se enviaria, editaria ou rejeitaria a resposta. Verificar fatos por código antes de avaliar estilo.

Para cada execução, comparar entrada, interpretação, decisão, resposta e estado final. Reportar falhas críticas individualmente, inclusive horário incompatível ou confirmação sem reserva. Uma pontuação agregada não resolve esses casos. A taxa aceitável, os critérios de bloqueio do CI e o orçamento de chamadas ainda precisam de decisão.
