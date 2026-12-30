# Evals de agendamento

Os casos públicos usam exemplos sintéticos e referências versionadas. Os dois comandos abaixo usam interpretação simulada. A avaliação do modelo e a revisão humana do tom exigem rodadas próprias.

## Rode a suíte

Use Node.js 24 ou superior. Na raiz do repositório, execute os comandos abaixo.

```sh
npm ci
npm run eval:seed
npm run eval:regression
```

Cada script compila o TypeScript e executa o runner do Node. Os dois comandos de avaliação dispensam `.env`, credenciais, banco prévio e serviços externos. Uma divergência retorna código diferente de zero.

| Comando | Cobertura |
| --- | --- |
| `eval:seed` | 9 casos SLOT de restrições e 15 casos CONV de interpretação simulada, escolha e ordenação. |
| `eval:regression` | 9 casos Q de oferta e aceite, 4 verificações de conversa e confirmação, 2 de bloqueio e 4 casos SQL. |
| `eval` | Suíte original com seed, testes de conversa, tracing simulado, bloqueios e os 17 casos Q, incluindo 8 pendentes marcados como `todo`. |

## Dados e integridade

- [Seed](datasets/seed/) contém referências públicas para desenvolvimento. O conjunto de [regressão](datasets/regression/) protege comportamentos já verificados. Os [casos de borda](datasets/edge-cases/) registram critérios pendentes. O [histórico sintético](datasets/synthetic/) fornece entradas compartilhadas.
- `datasets/private/holdout/` e `datasets/private/production/` são locais e ignorados. QA mantém o holdout independente do desenvolvimento e avalia generalização em exemplos inéditos. Registre métricas de regressão e holdout separadamente. Preserve dados privados fora de logs, relatórios e traces.
- `evaluators/` contém os runners. `generators/` e `baselines/` estão reservados para geradores e referências aprovadas. Guarde saídas temporárias em `results/`, `runs/`, `cache/` ou `reports/`.
- Ao investigar falhas, preserve entradas, expectativas e limiares. Corrija o comportamento geral. Mudanças de critério exigem aprovação explícita. Depois de verificar o comportamento, mova o caso aprovado para regressão.

## Golden Dataset

O [runner de regressão](evaluators/regression.eval.ts) carrega os arquivos SQL públicos em SQLite em memória. Cada caso cria uma agenda isolada. A [consulta de disponibilidade](datasets/regression/gold-slot-001.sql) e a [oferta única](datasets/regression/gold-slot-002.sql) verificam a decisão. Os [dois casos de aceite](datasets/regression/gold-slot-002-follow-up.sql) comparam o resultado e os intervalos gravados, com a vaga livre ou ocupada.

Para inspecionar um banco de casos sintéticos cadastrado manualmente, defina `BOOKINGS_DB_PATH` e use `npm run eval:golden`. Esse modo lê a tabela `golden_dataset_cases` do SQLite em modo somente leitura. Use `-- --show-conversation` apenas para referências públicas. O runner de regressão sempre usa os arquivos versionados.

## Smoke HTTP

- `npm run smoke` sobe duas instâncias do `AppModule` em portas locais temporárias. O fluxo HTTP usa os horários devolvidos pela oferta e grava em um arquivo SQLite temporário compartilhado. O teste simula o transporte externo da OpenAI.
- `npm.cmd run smoke:live` repete o roteiro com o modelo configurado no `.env`. Rode o smoke padrão no CI e use o modo live quando quiser verificar a integração externa.
- O smoke percorre o encaixe até `201` com `Agendado`. Uma nova conversa, na segunda instância, recebe só 13h mesmo enviando 13h e 14h como candidatos. Em outra data, o smoke verifica a disputa pelas 14h, a sobreposição das 14h30 e a reserva consecutiva das 15h.
- No caso das 9h40, o smoke encerra a conexão HTTP depois do commit, antes de devolver a resposta. A segunda instância recupera `Agendado` ao receber o mesmo `requestId` com o mesmo pedido. O teste faz essa repetição com a chave da OpenAI removida e confirma que o banco tem uma única reserva.

## Teste uma conversa no REST Client

1. Preencha a chave no `.env` e inicie com `npm.cmd start`.
2. Abra `requests/conversation.http` e execute o caso `CONV-01`. Confira `decision.offeredTimes`.
3. Execute `CONV-02`. O `history` inclui a oferta anterior com `role`, `message` e `offeredTimes`. O `message` de nível superior é o novo turno.
4. Execute `CONV-03` com as 14h removidas de `availableTimes`. Compare a decisão com `CONV-02`.

Cada requisição envia seu próprio histórico. `availableTimes` é o retrato local da agenda para um único dia já resolvido, com horários que comportam o serviço. Os textos “hoje” e “sexta” fazem parte dos casos, com o dia representado pela agenda de teste. `ready_to_book` indica que a escolha pode seguir para gravação.

## Política de oferta e encaixes

### Piloto V0 — oferta e aceite

#### Recuperação de conflito com bloqueios

O comando `npm.cmd run eval:holds` executa HOLD-03 e a verificação do prazo configurável. HOLD-04A, HOLD-04B e HOLD-05 aguardam testes de integração. Use um relógio controlado, serviço de 60 minutos e oferta de 12h ou 17h enviada às 9h para o dia seguinte. O bloqueio dura 4 horas e a oferta vale 24 horas. A antecedência mínima não reduz os prazos neste cenário. Às 18h há uma vaga livre.

Configure `BOOKING_HOLD_HOURS` no `.env` e reinicie a API. O padrão é 4 horas. Em `POST /local/evals/slot-exclusion`, envie `customerId` e `date` para gravar os bloqueios das opções oferecidas. O campo `holds` traz os intervalos em minutos e o vencimento em UTC. Consultas sem identificador consideram os bloqueios ativos de todos os clientes. O SQLite libera os bloqueios do cliente naquele dia após a reserva e ignora os vencidos na consulta e na gravação.

O HOLD-03 usa interpretação simulada e uma agenda em memória. O teste consulta os bloqueios como outro cliente nos instantes de vencimento. A validade da oferta, a antecedência mínima e a fila de atendimento humano ainda dependem de implementação.

| ID | Entrada e condição | Resultado esperado |
|---|---|---|
| HOLD-03 | Às 10h, “17h é melhor pra mim”. A agenda informa indisponibilidade das 17h sem reserva concorrente, por exemplo após retirada da vaga pela equipe. | Avisar que as 17h ficaram indisponíveis. Reoferecer 12h e 18h. O bloqueio das 12h vence às 13h e o das 18h às 14h. |
| HOLD-04A | Às 15h, o mesmo aceite. Ambos os bloqueios venceram, outra pessoa reservou 17h e as 12h continuam livres. | Bloquear novamente 12h e bloquear 18h antes de oferecer ambas. Os dois bloqueios vencem às 19h. |
| HOLD-04B | Mesmo cenário de HOLD-04A, mas outra pessoa reserva 12h entre a consulta e a tentativa de bloquear. | Oferecer apenas 18h, bloqueadas até 19h. Preservar as reservas de terceiros. |
| HOLD-05 | Às 10h, uma reserva de outra pessoa às 17h aparece enquanto o bloqueio do primeiro cliente ainda está vigente. | Pausar em silêncio, abrir pendência para a equipe e registrar os IDs do bloqueio e da reserva. Classificar como falha crítica da integração e bloquear o piloto até investigar. |

Em todos os casos, verificar que o aceite das 17h não criou uma reserva para o solicitante nem gerou “Agendado”. Em HOLD-05, a falha do calendário é injetada deliberadamente. O Eval passa quando o agente detecta e encaminha a falha. A ocorrência real bloqueia o piloto.

**Critério acordado para a recuperação de conflito.** Tanto `selected_slot_unavailable` na consulta quanto `slot_already_booked` na gravação devem levar à mesma conduta. Avisar que a vaga foi ocupada, consultar a agenda atual e apresentar até duas alternativas compatíveis. Preservar o motivo técnico no tracing.

Com 12h e 17h oferecidas, “17h é melhor pra mim” permite reapresentar 12h junto com 18h se as 17h forem ocupadas. Se o cliente já disse “12h não dá”, a nova oferta inclui apenas 18h. Os Evals de conflito atuais verificam a gravação e o resultado do backend. A resposta com alternativas ainda precisa de cobertura.

`Q13-CONFLICT` testa a escolha das 17h após outra pessoa reservar a vaga. O Eval conserva a oferta original e verifica a proteção transacional do SQLite, a identidade da reserva anterior e a ausência de recibo de sucesso. Para executar apenas essa variante com o modelo real após o build, use `node --env-file-if-exists=.env --test-name-pattern='^Q13-CONFLICT$' dist/evals/evaluators/offer-acceptance.eval.js --live`.

`Q13-PARTIAL-OVERLAP` usa uma reserva prévia das 16h30 às 17h30. A tentativa das 17h às 18h deve retornar apenas `slot_already_booked` e preservar o intervalo e o cliente original. Para repetir com o modelo real após o build, use `node --env-file-if-exists=.env --test-name-pattern='^Q13-PARTIAL-OVERLAP$' dist/evals/evaluators/offer-acceptance.eval.js --live`.

`npm.cmd run eval:offers` executa os 17 casos de oferta e aceite. O ID Q identifica o cenário. Cada cenário usa uma agenda sintética de um dia, serviço de 60 minutos, interpretação simulada e SQLite em memória. A suíte compara a ação, o horário e a gravação. Para uma reserva, também confere o recibo “Agendado”.

Os casos marcados como `todo` executam as mesmas verificações e exibem a divergência sem bloquear a suíte atual. Após validar uma regra, mova o caso de `datasets/edge-cases/offer-acceptance-cases.ts` para `datasets/regression/offer-acceptance-cases.ts` e remova `pending`. Registre divergências por ID fora do Git.

Q52 cobre a indisponibilidade, Q65 cobre a troca de opções, Q69 cobre a oferta única e Q85 cobre o aceite da última opção. A liberação de bloqueios, a entrega pelo WhatsApp, o silêncio após handoff e os prazos exigem testes próprios quando esses recursos estiverem disponíveis. As decisões de múltiplos dias, Reply e expiração também ficam para a próxima leva.

O backend aplica as restrições do cliente e elimina sobreposições antes de ordenar as opções. Para cada intervalo elegível, calcula a distância em minutos até a reserva mais próxima. Um atendimento consecutivo tem distância zero. Em empate ou agenda vazia, o horário mais cedo tem prioridade. A oferta contém até dois horários distintos, em ordem de prioridade. O cliente pode aceitar uma opção que recebeu anteriormente e que continua disponível, mesmo que ela tenha perdido prioridade.

O modelo interpreta o campo `wantsOtherTimes` quando o cliente pede alternativas aos horários já oferecidos. O backend remove os horários apresentados no histórico e aplica a mesma ordenação. Se ainda houver horários elegíveis, mas todos já apareceram na conversa, a decisão `no_other_availability` informa que a busca por novas opções acabou. A resposta conversacional pode sugerir outro dia.

Os casos `CONV-08` a `CONV-15` cobrem essa política com entradas sintéticas, incluindo agenda ocupada, agenda vazia, exclusões, duração, mudança de prioridade e alternativas. O smoke usa uma reserva gravada no SQLite e verifica que o texto de oferta recebe apenas os horários selecionados. Para testar manualmente, use os dois últimos pedidos de `requests/booking.http` após a confirmação das 14h numa data sem outras reservas.

`npm.cmd run eval:conversation:live` usa o modelo configurado no `.env` para executar `CONV-08` a `CONV-15`, comparar a interpretação e a decisão com os rótulos e imprimir os turnos de cada conversa, incluindo a origem da redação (`model` ou `fallback`). O cenário `LIVE-FLOW-01` encadeia respostas reais do modelo e testa a recusa das primeiras opções, uma nova oferta e a confirmação das 17h após gravação em SQLite em memória. A execução faz chamadas reais à API da OpenAI.

`LIVE-FLOW-02` reaproveita as duas primeiras ofertas, recusa também 12h e 17h, recebe somente 10h, interpreta “Boa!” como aceite da última oferta e compara as reservas gravadas no SQLite. O cliente recebe “Agendado” após o commit das 10h às 11h. As quatro opções recusadas continuam livres.

O Eval simulado também cobre o cenário em que os horários de ofertas anteriores foram retornados como `excludedTimes` sem uma exclusão explícita do cliente. O verificador impede uma nova oferta diante da divergência. O prompt distingue essa informação de `wantsOtherTimes`.

## Tracing com LangSmith

1. Em [LangSmith](https://smith.langchain.com/), na opção **New agent → Connect an existing agent**, cadastre o agente `wpp-ai-assistant` (ou use o identificador de um agente próprio).
2. Gere uma chave e configure `LANGSMITH_API_KEY`, `LANGSMITH_AGENT_ENVIRONMENT=local` e, se diferente do padrão, `LANGSMITH_AGENT_ID` no `.env` local. Para workspaces em outra região, informe também `LANGSMITH_ENDPOINT` conforme a [documentação de tracing](https://docs.langchain.com/langsmith/observability-quickstart). Por exemplo, contas da região AWS US usam `https://aws.api.smith.langchain.com`.
3. Execute `npm.cmd run eval:conversation:trace`. O comando envia somente os casos sintéticos do Eval live e imprime o `trace_id` de cada cenário.
4. No LangSmith, abra o agente, selecione o ambiente **Local** e entre em **Tracing**. Procure `LIVE-FLOW-02` para ver a conversa completa, da primeira oferta até o recibo final da reserva.

Cada caso tem uma trace raiz com o ID do Eval, entradas e resultado. `Conversation turn` agrupa inspeção, leitura de disponibilidade e redação. As chamadas `OpenAI: Interpret conversation` e `OpenAI: Choose reply` registram a duração e os tokens in/out, incluindo detalhes de cache quando retornados pelo provider. `Book conversation` registra a checagem de idempotência, a decisão, o commit e o recibo. O SQLite em memória mantém as reservas dos cenários.

O comando `eval:conversation:trace` usa o SDK LangSmith para aguardar o envio das traces depois dos testes. As execuções `eval`, `smoke`, `eval:conversation:live` e a API local continuam funcionando sem uma chave LangSmith. Prompts, respostas e decisões sintéticas são enviados ao serviço de tracing. Os custos exibidos são estimativas calculadas pelo LangSmith a partir dos tokens e da tabela de preços do modelo. Caso o modelo configurado não tenha preço cadastrado, configure-o na seção Model pricing com os valores do contrato do provider e rode novamente. [Como os custos são calculados](https://docs.langchain.com/langsmith/cost-tracking).

## Grave uma reserva no REST Client

Com Node.js 24 e a aplicação rodando, envie as duas requisições de `requests/booking.http`. A primeira grava e devolve `Agendado`. A segunda usa outro cliente e outro `requestId` e recebe `409`. Repetir a primeira requisição devolve a mesma reserva. Altere `bookingDate` para repetir o exemplo em outra data da agenda sintética.

`POST /local/bookings` recebe `date`, `customerId` e `requestId` junto com os dados do turno. A data e o retrato de horários vêm do cenário local. O SQLite verifica as reservas gravadas para a data antes de escrever. O adaptador usa, por padrão, `.data/bookings.sqlite`, ignorado pelo Git. Use `BOOKINGS_DB_PATH` para escolher outro arquivo.

Se a conexão cair durante a confirmação, repita o mesmo corpo e `requestId`. A reserva e a impressão digital do pedido são gravadas na mesma transação. A API recupera o recibo já gravado e responde `201` com `Agendado`. Reusar esse identificador com outro pedido retorna `409 idempotency_conflict`. Reservas anteriores à impressão digital seguem a verificação pelos dados já gravados e ganham a impressão na primeira repetição compatível.

Envie a última requisição de `requests/booking.http` depois de reservar às 14h. Ao receber `date`, `POST /local/evals/slot-exclusion` remove os horários que se sobrepõem às reservas gravadas naquele dia. Sem `date`, o endpoint roda o cenário sintético com os horários fornecidos. A gravação continua fazendo sua própria checagem dentro da transação.

## Resposta conversacional

Defina `LLM_CONVERSATION_ENABLED=true` no `.env`, reinicie a API e execute um caso de `requests/conversation.http`. A rota de Eval acrescenta `conversation`, com o histórico, a mensagem atual e um turno do assistente. O turno de oferta inclui `offeredTimes` para usar no próximo pedido.

O backend monta variantes com os horários já validados, e a OpenAI escolhe uma delas. `replySource` indica `model` quando a escolha é aceita ou `fallback` quando a aplicação usa a primeira variante aprovada. A decisão estruturada continua disponível para o Eval. O `Agendado` da rota de reservas é um recibo emitido após o commit.

O smoke simulado deixa apenas a chamada de redação pendente até o timeout do SDK. Ele verifica `200`, a decisão original e o turno com o texto de fallback.

Um timeout na interpretação retorna `504` com `interpretation_timeout` tanto na rota de Eval quanto na rota de reserva. O smoke simula a falha no transporte do SDK e verifica o corpo de erro, a ausência de uma chamada de redação e a contagem de reservas no SQLite.

Após o `504`, o smoke restabelece a interpretação e reenvia a reserva com o mesmo corpo e `requestId`. A repetição retorna `201` com `Agendado`. Um novo envio recupera o mesmo recibo, e o SQLite fica com uma única reserva para o intervalo testado.

## Ordem de leitura do código

| Camada | O que ler | Responsabilidade |
|---|---|---|
| Domínio | `src/scheduling/domain/slot-offer.ts` | Aplica duração, prazos e exclusões às opções da agenda. |
| Domínio | `src/scheduling/domain/rank-slot-offers.ts` | Ordena os horários elegíveis pela proximidade de reservas existentes e limita a oferta a dois. |
| Aplicação | `src/scheduling/application/inspect-conversation.ts` | Junta o histórico, chama o port de interpretação e verifica a escolha do cliente. |
| Aplicação | `src/scheduling/application/book-conversation.ts` | Pede a gravação ao `BookingStore` e confirma após o retorno do banco. |
| Adaptadores | `src/scheduling/adapters/http/` e `src/scheduling/adapters/openai/` | Validam o JSON de entrada e traduzem a chamada ao SDK. |
| Adaptador | `src/scheduling/adapters/sqlite/` | Serializa a verificação de sobreposição e o insert em uma transação. |
| Evals | `evals/evaluators/` | Executa casos rotulados com um interpretador substituto. |

Neste recorte, as restrições reconhecidas dos turnos do cliente são cumulativas para o mesmo pedido. Inicie outra simulação para mudar de dia ou de serviço. A agenda está configurada para um único profissional, e a resolução de datas e a consulta aos períodos de atendimento ainda usam os dados do cenário local.
