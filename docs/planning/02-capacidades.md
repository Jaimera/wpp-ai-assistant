# Mapa de capacidades

**P0** protege o comportamento local ou o portfólio. **P1** fecha o fluxo de piloto. **P2** cobre diagnóstico adicional ou produção condicional. A prioridade é recomendada. As dependências representam pré-requisitos para validar a fatia completa. A coluna de paralelismo pressupõe contratos estáveis e fixtures isoladas. O [roteiro](04-roteiro.md) detalha a ordem.

| ID | Capacidade | Domínio | Objetivo | Escopo | Requisitos | ADRs relacionados | Depende de | Prioridade | Em paralelo com |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Consultar disponibilidade real | Agenda | Mostrar vagas do profissional para uma data e duração conhecidas. | Um profissional, dia e duração conhecidos. | R01 | — | — | P0 | C04, C18, C20 |
| C02 | Reservar sem sobreposição | Agenda | Garantir uma única reserva por intervalo e confirmar após commit. | Escrita transacional, sem transporte externo. | R02, R22 | ADR 0002 | C01 | P0 | C05 |
| C03 | Recuperar reserva após falha HTTP | Agenda | Devolver o mesmo recibo sem repetir a gravação ou a interpretação. | Replay HTTP de pedido idêntico. | R03, R22 | — | C02 | P0 | C06, C07, C09 |
| C04 | Interpretar restrições de horário | Conversa | Preservar limites explícitos mesmo com erro de interpretação. | Turno e histórico de um pedido com data resolvida. | R04, R23 | — | — | P0 | C01, C18, C20 |
| C05 | Oferecer encaixes e alternativas | Oferta | Reduzir ociosidade e oferecer até duas vagas reais por vez. | Um dia e candidatos elegíveis. | R04, R05 | — | C01, C04 | P0 | C02 |
| C06 | Proteger vagas temporariamente | Oferta | Evitar disputa enquanto o cliente decide. | Cliente e data no cenário local. | R06 | ADR 0002 | C01, C05 | P0 | C03, C07, C09 |
| C07 | Reconhecer aceite inequívoco | Conversa | Autorizar a escolha sem pedir confirmação redundante. | Intenção com histórico controlado. | R07, R23 | ADR 0001 | C04, C05 | P0 | C03, C06, C09 |
| C08 | Tratar dúvida e aceite condicionado | Conversa | Evitar converter reação, pergunta ou preferência incerta em reserva. | Dúvida, condição e retomada. | R04, R08 | ADR 0001 | C04, C07 | P1 | C10, C11, C15, C16 |
| C09 | Proteger a resposta e o fallback | Conversa | Manter o tom da equipe sem inventar fatos. | Redação opcional com variantes aprovadas. | R09, R23, R28 | — | C04, C05 | P0 | C03, C06, C07 |
| C10 | Reavaliar vaga perdida | Oferta | Recuperar conflitos sem confirmar a vaga perdida. | Reconsulta e bloqueio das alternativas. | R05, R06, R10 | ADR 0002 | C02, C06, C07 | P1 | C08, C11, C15, C16 |
| C11 | Buscar datas compatíveis | Oferta | Respeitar o dia solicitado e os dias liberados pela equipe. | Dias liberados e exceções de sábado. | R04, R11 | — | C01, C04, C05 | P1 | C08, C10, C15, C16 |
| C12 | Receber mensagens sem duplicação | Mensageria | Preservar turnos mesmo com reentrega ou reinício. | Recepção e agrupamento sem escrita na agenda. | R12, R22 | — | — | P1 | — |
| C13 | Vincular aceite à oferta válida | Oferta | Autorizar apenas opções atribuíveis ao destinatário e ao pedido. | Identidade, vigência e Reply. | R06, R07, R13, R22, R26 | ADR 0001 | C06, C07, C12 | P1 | C15, C16 |
| C14 | Confirmar reserva pelo WhatsApp | Mensageria | Concluir um agendamento real e controlar reenvios. | Ponta a ponta com canal simulado. | R02, R07, R09, R12, R14, R22, R23 | ADR 0001, ADR 0002 | C02, C03, C09, C12, C13 | P1 | C15, C16 |
| C15 | Gerenciar agenda pelo celular | Equipe | Permitir gestão pela equipe no mesmo serviço do agente. | Cinco fluxos e migração conferida. | R02, R15, R24 | ADR 0002, ADR 0003 | C01, C02, C06 | P1 | C08, C10, C11, C16, C13, C16, C14, C16 |
| C16 | Transferir conversa à equipe | Equipe | Interromper automação e preservar o motivo da intervenção. | Pausa, motivo, fila e retomada. | R10, R16, R25 | — | C12 | P1 | C08, C10, C11, C15, C13, C15, C14, C15 |
| C17 | Cancelar por solicitação do cliente | Conversa | Liberar a vaga e responder com cordialidade. | Cancelamento pelo cliente. | R17 | ADR 0002 | C12, C15 | P1 | C19 |
| C18 | Avaliar regressões e tom | Qualidade | Distinguir erros de entendimento, decisão, gravação e redação. | Referências manuais e casos sintéticos. | R09, R18, R28 | — | — | P0 | C01, C04, C20 |
| C19 | Rastrear execução e custo | Qualidade | Diagnosticar latência, consumo e falhas por turno. | Tracing sintético opt-in. | R19, R28 | — | C18 | P2 | C17 |
| C20 | Preparar publicação segura | Operação | Proteger segredos e dados reais no portfólio. | Repositório e demonstração pública. | R20 | — | — | P0 | C01, C04, C18 |
| C21 | Operar e recuperar o serviço | Operação | Preparar produção se o piloto avançar. | Produção condicional e recuperação. | R21 | ADR 0002, ADR 0003 | C14, C15, C16 | P2 | — |

Os critérios de aceite, testes e Evals de cada capacidade estão na [matriz de rastreabilidade](03-rastreabilidade.md). Os ADRs indicam relações de arquitetura ainda sem força normativa.
