# Estratégia de tecnologia para o portfólio de AI Engineering

O projeto tem dois objetivos. A barbearia precisa de um atendimento que respeite a agenda e permita à equipe assumir a conversa. O portfólio precisa demonstrar, com evidências reproduzíveis, como o sistema se comporta quando o modelo erra, uma vaga muda ou uma resposta chega tarde.

**Direção de trabalho.** TypeScript de ponta a ponta, com Node.js e NestJS. O primeiro experimento de orquestração vai comparar LangGraph com uma máquina de estados explícita no ciclo da oferta ao recibo. A hipótese é que o grafo reduz o esforço para incluir um novo caminho sem perder garantias de negócio. A mudança escolhida para testar essa hipótese é o takeover durante a redação, em C16.

Este documento registra oportunidades e hipóteses. A adoção de dependências, a política de produção e a autorização para implementar passam pelas decisões e especificações do projeto.

## Ponto de partida

O [mapa de capacidades](../planning/02-capacidades.md), a [rastreabilidade de R01 a R28](../planning/03-rastreabilidade.md) e o [roteiro](../planning/04-roteiro.md) vinculam os experimentos a necessidades do negócio. A [validação com os dois integrantes da equipe](../politicas-do-piloto.md) ainda precisa confirmar os prazos de bloqueio, validade da oferta e exceções de sábado.

- **Aplicação local.** O [backend](../../package.json) usa TypeScript, Node.js 24+, NestJS, SDK da OpenAI, SQLite e LangSmith. A [interpretação](../../src/scheduling/adapters/openai/extract-slot-exclusions.ts) extrai restrições e intenção. O [backend](../../src/scheduling/application/inspect-conversation.ts) decide quais horários são elegíveis. A [redação](../../src/scheduling/application/draft-conversation.ts) escolhe entre variantes autorizadas e tem fallback.
- **Reserva.** O [caso de uso](../../src/scheduling/application/book-conversation.ts) verifica o replay por `requestId` e fingerprint. O [adaptador SQLite](../../src/scheduling/adapters/sqlite/sqlite-booking-store.ts) protege a escrita com `BEGIN IMMEDIATE` no mesmo arquivo. O recibo “Agendado” depende da gravação ou da recuperação de uma reserva confirmada.
- **Limites atuais.** O histórico recebido ajuda a interpretar a escolha, mas a prova de oferta entregue ainda depende de C13. O [worker](../../src/app.worker.ts) está vazio. A integração real com WhatsApp, a ordenação por conversa, o takeover e a reconciliação de envio incerto ainda exigem especificação.
- **Qualidade.** O [guia de Evals](../../evals/README.md) descreve testes simulados, chamadas live, Golden Dataset e tracing sintético opt-in. A matriz diferencia a cobertura atual das medições propostas.

## Matriz de cobertura

As classificações se aplicam ao uso indicado. **Forte aderência arquitetural** atende a uma necessidade direta. **Trade-off educacional razoável** justifica um experimento delimitado. **Complexidade desnecessária** indica custo adicional sem benefício demonstrado neste cenário. **Não aplicável** indica ausência de caso de uso no escopo atual. O [índice de ADRs](../adr/README.md) informa o status de cada referência. O traço indica que não há ADR diretamente associado.

| Tecnologia ou capacidade | Caso de negócio | Classificação | Justificativa arquitetural | ADR relacionado | Implementação proposta | Evidência mensurável de portfólio |
|---|---|---|---|---|---|---|
| Orquestração com estado | C12–C14, C16 · continuidade, reentrega e intervenção | Forte aderência arquitetural | A conversa atravessa requisições e reinícios. A API stateless precisa consultar estado compartilhado. | 0001, 0002 | Persistir etapa, versão, referências de oferta e estado de atendimento. Separar deduplicação da mensagem, reserva e entrega. | Reproduzir reentrega e reinício. Contar transições, reservas e envios por pedido e comparar o estado final com o esperado. |
| LangGraph em TypeScript | C07, C09, C13, C14, C16 · oferta até recibo | Trade-off educacional razoável | Nodes, edges e checkpoints tornam explícitos os caminhos de recuperação. O custo é manter estado, versões e coordenação de runs. | 0001, 0002 | Comparar um grafo com uma máquina de estados usando os mesmos casos de uso e adaptadores. Introduzir C16 nas duas versões. | Tempo de mudança, pontos de edição, regressões e comportamento após restart. Publicar os dois diffs e o roteiro de reprodução. |
| LangChain em TypeScript | C04, C07, C09 · interpretação e redação | Trade-off educacional razoável | Um adaptador de modelo permite estudar integração e contratos. O SDK atual já atende R23. | — | Experimentar um adaptador isolado de interpretação, preservando o SDK como referência. Verificar configuração, schema, erros e uso de tokens. | Comparar decisões por caso, falhas de parsing, latência e esforço para trocar o adaptador com entradas equivalentes. |
| Tool calling para reservar ou cancelar | C02, C14, C17 · alterações na agenda | Complexidade desnecessária | O backend já conhece a ação autorizada. Dar ao modelo a escolha da escrita amplia os caminhos que precisam de proteção. | 0001, 0002 | Manter chamadas determinísticas aos casos de uso. Se surgir uma consulta ambígua entre fontes, testar seleção de tools somente de leitura em laboratório. | Demonstrar ausência de escrita diante de intenção ambígua ou instrução maliciosa. Se houver experimento, medir seleção correta e chamadas indevidas. |
| Structured outputs e guardrails | C04, C07–C10, C13 · intenção, horários e confirmação | Forte aderência arquitetural | O schema verifica formato. A validade da escolha depende do horário, do destinatário, da oferta e da agenda. | 0001, 0002 | Manter validação em runtime e regras determinísticas. Testar omissão de exclusões, oferta forjada, resposta fora das opções e conflito na escrita. | Relatar falsos aceites e rejeições por cenário. Conferir horários oferecidos, estado persistido e ausência de confirmação indevida. |
| Human-in-the-loop | C10, C16 · takeover e pendências | Forte aderência arquitetural | A equipe precisa controlar quem responde quando há dúvida ou conflito crítico. | 0002 para HOLD-05 | Registrar motivo, responsável e estado da conversa. Invalidar a resposta pendente quando a equipe assumir. Exigir liberação explícita para novo fluxo. | Medir respostas automáticas após takeover, pendências duplicadas e tempo até disponibilizar o caso à equipe. |
| AI Evaluations | C04, C07–C09, C18 · interpretação, decisão e tom | Forte aderência arquitetural | Um resultado agregado pode ocultar reserva indevida ou uma resposta factualmente errada. | — | Comparar saída do modelo, decisão do backend, texto final e efeitos. Manter Evals live separados dos testes com stubs e da revisão da equipe. | Matriz por ID, versão e execução. Medir acertos, falsos aceites, regressões críticas e distribuição de enviar, editar ou rejeitar. |
| Golden Dataset | C18 · regressão de conversas e reservas | Forte aderência arquitetural | Referências revisadas permitem reproduzir a mesma agenda e distinguir mudanças de regra de variação do modelo. | — | Reconciliar IDs de SQL e código. Versionar entrada, contexto, resultado esperado e revisão humana. Manter casos novos separados dos usados para ajustar prompts. | Demonstrar replay por versão e comparar decisão, recibo e intervalos gravados. Listar casos pendentes e diferenças entre catálogo e suíte. |
| LangSmith | C18, C19 · diagnóstico de conversas sintéticas | Forte aderência arquitetural | O projeto já rastreia chamadas do modelo e passos de negócio. O tracing ajuda a localizar a etapa que falhou. | — | Reutilizar o tracing opt-in. Comparar execuções pelo ID do caso e versão do prompt. Experimentar avaliadores sobre referências revisadas. | Trace de um caso reproduzível com duração, tokens e custo estimado. Demonstrar que a execução normal não exporta traces. |
| Observabilidade do agente | C09, C14, C16, C19 · decisões, fallback e recuperação | Forte aderência arquitetural | A investigação exige ligar interpretação, decisão, ação e resultado persistido ao mesmo turno. | 0001, 0002 | Correlacionar IDs sintéticos de caso, turno e pedido. Registrar transições, motivo de pausa, retries, fallback e resultado do commit. | Reconstruir uma falha por etapa. Reportar latência por turno, taxa de fallback e custo estimado por agendamento concluído. |
| OpenTelemetry | C12, C14, C19, C21 · diagnóstico entre processos | Trade-off educacional razoável | A correlação entre HTTP, worker e persistência ganha valor quando há fronteiras reais. O worker atual ainda não processa eventos. | 0002 para escrita | Experimentar propagação de contexto entre dois processos locais com exportação local e atributos mínimos. | Trace com relação causal entre ingresso, consumo e escrita. Comparar latência com e sem instrumentação e verificar ausência de dados pessoais. |
| PostgreSQL | C02, C03, C12, C21 · concorrência e recuperação | Trade-off educacional razoável | O SQLite protege o arquivo compartilhado local. A topologia com processos e banco separados ainda precisa de decisão. | 0002 | Comparar em ambiente descartável a proteção de intervalos, transações, idempotência e restauração. | Medir conflitos, latência de escrita, reservas duplicadas e tempo de recuperação sob a mesma carga. |
| RAG e pgvector | C01, C05, C13 · disponibilidade e autorização | Não aplicável | Vagas, bloqueios e ofertas exigem leitura exata do estado vigente. Similaridade textual não estabelece disponibilidade. | 0001, 0002 | Consultar a agenda e o registro de ofertas. Reavaliar retrieval se houver uma base documental autorizada e perguntas que exijam busca semântica. | Demonstrar a origem de cada decisão e a revalidação no commit. Para um caso documental futuro, medir recuperação e fidelidade à fonte. |
| Docker Compose | C21 · recuperação do serviço | Forte aderência arquitetural | R21 prevê frontend, backend e banco separados se o piloto avançar para produção. | 0002, 0003 | Ensaiar inicialização, reinício, restauração e rollback com dados sintéticos. | Registrar tempo de recuperação e comparar reservas confirmadas antes e depois do ensaio. |
| Terraform | C21 · provisionamento na DigitalOcean | Complexidade desnecessária | A topologia e a repetição do provisionamento ainda não foram demonstradas. | — | Reavaliar quando houver ambientes repetidos ou necessidade comprovada de detectar drift. | Medir passos manuais, tempo de reconstrução e diferenças entre ambientes antes de propor IaC. |
| Python e FastAPI | Camada de IA e API | Não aplicável | A direção escolhida é TypeScript de ponta a ponta. Um segundo runtime introduziria um contrato remoto e outra superfície de operação. | — | Usar o backend NestJS e os adaptadores TypeScript. Reservar Python para outro projeto. | Reproduzir o experimento com a mesma toolchain e os testes do projeto. |

## Experimento de orquestração

### Pergunta e desenho

**O que muda quando a equipe assume uma conversa durante a redação?** A comparação deve mostrar quanto trabalho exige acrescentar esse caminho e se a mudança preserva as garantias já verificadas.

A máquina de estados explicita eventos, transições e persistência no backend. O grafo organiza as mesmas decisões em nodes e edges. LangGraph pode chamar o SDK da OpenAI diretamente. Manter LangChain fora desta comparação permite atribuir diferenças à orquestração. [LangGraph em TypeScript](https://docs.langchain.com/oss/javascript/langgraph/overview) · [Modelos em LangChain](https://docs.langchain.com/oss/javascript/langchain/models)

1. **Fixar a referência.** Usar as mesmas fixtures, relógio controlado, regras de agenda, adaptadores, respostas simuladas do modelo e canal simulado. Congelar os casos de aceite, recusa, conflito e recuperação. Manter os cenários de entrega real condicionados à definição de C13 e C14.
2. **Construir duas versões comparáveis.** Em ambas, percorrer oferta, escolha, validação, tentativa de reserva e recibo. Exercitar `LIVE-FLOW-02` com respostas reproduzíveis e as variantes de conflito Q13. Medir o esforço inicial separadamente.
3. **Introduzir C16.** Aplicar o mesmo requisito e a mesma suíte de aceitação às duas versões. Registrar tempo de implementação e depuração, arquivos e pontos de transição alterados, mudanças de contrato, regressões e esforço de recuperação. Identificar a ordem dos experimentos, pois a segunda versão se beneficia do aprendizado da primeira.
4. **Comparar.** Usar o mesmo conjunto de verificações antes e depois da mudança. Relatar os resultados por caso, incluindo falhas e complexidade operacional. Se o grafo reduzir o esforço de evolução com garantias equivalentes, avaliar sua adoção. Se a diferença for inconclusiva, manter a máquina de estados como referência e repetir com outro caminho.

### Hipótese de takeover e retomada

A equipe assume enquanto o modelo prepara a resposta. O sistema registra a intervenção e invalida a resposta pendente. A equipe conclui o atendimento. Após liberação explícita, **a próxima mensagem do cliente** inicia um novo fluxo. O experimento preserva as reservas, recibos e registros de entrega anteriores. A retomada não reaproveita a autorização de uma oferta antiga.

| Situação injetada | Resultado esperado no experimento |
|---|---|
| O modelo termina depois do takeover | Descartar a resposta tardia. Registrar o motivo e verificar que o canal simulado não recebeu uma nova resposta automática. |
| Outra instância recebe o mesmo evento ou o worker reinicia | Recuperar a pausa, preservar uma única pendência e impedir que um worker antigo envie o rascunho. |
| A agenda muda durante o atendimento humano | A equipe encerra o caso. A liberação por si só não dispara mensagem. No novo turno, consultar novamente a agenda e aplicar as regras de autorização vigentes. |
| Um evento anterior à liberação chega atrasado | Conferir identidade e ordem do evento. A reentrega antiga não inicia uma conversa nova. Se a ordem for incerta, manter o caso pendente. |
| A reserva foi gravada antes da intervenção | Recuperar o recibo pelo pedido original. Preservar a reserva e reconciliar qualquer envio incerto antes de tentar novamente. |
| A equipe assume após o início de um envio externo | Registrar a incerteza e verificar o resultado no canal. Separar esse caso da resposta que ainda aguardava envio. |

O teste de concorrência deve pausar a redação com uma barreira controlada, registrar o takeover e só então liberar o modelo. Repetir com a intervenção entre a validação da resposta e o envio. Uma leitura isolada do estado antes da chamada externa deixa uma janela de corrida. A decisão de coordenação precisa definir como ordenar intervenção e autorização de envio e como tratar um envio já iniciado.

### Estado, recuperação e efeitos

- **Conversa.** Um identificador de fluxo e uma versão permitem distinguir a execução ativa de uma resposta antiga. O estado compartilhado precisa sobreviver ao restart. Definir como serializar eventos da mesma conversa e deduplicar mensagens por identidade estável.
- **Agenda.** A disponibilidade pode mudar entre oferta e aceite. A escrita verifica conflito na transação. Um checkpoint não prova entrega, vigência nem disponibilidade. Conversas distintas ainda podem disputar a mesma vaga.
- **Canal.** Uma gravação confirmada e uma mensagem entregue são fatos distintos. O replay pelo `requestId` protege a reserva. A entrega exige identificação e reconciliação próprias.
- **LangGraph.** Um checkpointer persistente permite recuperar o estado pela thread. Ao retomar após `interrupt()`, o node recomeça do início. Isolar efeitos antes da interrupção ou torná-los idempotentes. No takeover, encerrar o fluxo anterior e usar uma nova identidade no próximo turno autorizado. [Persistência](https://docs.langchain.com/oss/javascript/langgraph/persistence) · [Interrupções](https://docs.langchain.com/oss/javascript/langgraph/interrupts)

## Evidência do portfólio

### Avaliar por camada

1. **Regras e efeitos.** Usar `npm.cmd run eval` e `npm.cmd run smoke` como referências locais. Comparar ação, intervalo, recibo e estado final. Separar a perda normal de vaga do conflito crítico HOLD-05, que exige silêncio, pendência e investigação. Os casos pendentes permanecem visíveis.
2. **Golden Dataset.** O [runner de regressão](../../evals/evaluators/regression.eval.ts) carrega os casos SQL em memória. Cada cenário usa uma agenda isolada e interpretação simulada. A evidência cobre a decisão e os efeitos. Registrar separadamente o desempenho do modelo.
3. **Modelo.** Nos Evals live, registrar versão do prompt, modelo, configuração, ID do caso, número de repetições e resultado por tentativa. Comparar interpretação, decisão e redação. Uma resposta válida pelo schema ainda pode omitir uma restrição. Medir falsos aceites sobre os casos sem autorização e falsas rejeições sobre os casos autorizados.
4. **Revisão humana.** Apresentar à equipe amostras sem revelar a origem da resposta. Registrar se enviaria, editaria ou rejeitaria e o motivo. Antes de usar um avaliador por modelo para tom, comparar seus julgamentos com os da equipe e investigar divergências. [LangSmith Evaluation](https://docs.langchain.com/langsmith/evaluation)

### Medir operação e custo

A [instrumentação atual](../../evals/evaluators/conversation-tracing.ts) cria uma trace por caso sintético quando habilitada. Comparações futuras exigem o mesmo conjunto de casos e condições documentadas.

- **Latência.** Medir duração por chamada, turno e fluxo. Separar tempo de processamento, espera em fila e atendimento humano. Informar tamanho da amostra e distribuição.
- **Custo.** Registrar tokens de entrada, saída e cache quando disponíveis, modelo e tabela de preços. Dividir o custo estimado de todas as tentativas pelo número de agendamentos concluídos na mesma amostra. Se faltar preço ou não houver conclusão, informar indisponibilidade.
- **Diagnóstico.** Usar LangSmith para examinar o comportamento do modelo. Experimentar OpenTelemetry para correlacionar HTTP, worker e banco entre processos. Propagar contexto técnico e excluir conteúdo de mensagens, credenciais e identificadores pessoais. [Propagação de contexto](https://opentelemetry.io/docs/concepts/context-propagation/) · [Dados sensíveis](https://opentelemetry.io/docs/security/handling-sensitive-data/)

Cada demonstração deve incluir cenário sintético, versão do código e do dataset, instruções de reprodução, resultado esperado e observado, falhas conhecidas e evidência sanitizada. Preservar divergências críticas individualmente. Limiares de release, SLOs e orçamento dependem de decisão explícita. Antes de publicar, seguir a [change C20](../../openspec/changes/revisar-publicacao-do-portfolio/proposal.md) e a conferência pessoal do material e do histórico.

## Decisões e próximos passos

O [índice de ADRs](../adr/README.md) registra 0001 sem status declarado e 0002 e 0003 como Proposed. Nenhum ADR aceito exige substituição. A referência ao registro de ofertas, à escrita compartilhada e à agenda móvel indica relação com as propostas existentes. A ativação do piloto continua condicionada à validação operacional.

- **C18 e C19.** Reconciliar o catálogo e estabelecer uma referência reproduzível de qualidade, custo e latência. Resolver divergências de política antes de transformar casos em critérios de release.
- **C12, C13, C14 e C16.** Antes da adoção de um orquestrador, entrevistar o responsável com `adr-skill` sobre persistência, concorrência por conversa, prova de entrega e autorização de retomada. A hipótese de C16 orienta o experimento local. A política real exige validação com a equipe.
- **C21.** Comparar topologias, recuperação e operação antes de escolher banco e infraestrutura. Avaliar OpenTelemetry quando houver fronteiras observáveis. Discutir retenção e exportação de dados antes de instrumentar conversas reais.

Registrar decisões significativas após confirmação do resumo da entrevista. Se uma escolha futura substituir um ADR aceito, propor um novo ADR com justificativa e vínculos entre os dois registros. Manter a aprovação explícita do responsável.
