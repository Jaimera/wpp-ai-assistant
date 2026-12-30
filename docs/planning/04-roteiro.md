# Roteiro de mudanças OpenSpec

Ordem proposta para **especificar e verificar**. A mudança C20 tem proposta, design, especificação e tarefas abertas. Os demais nomes são candidatos. O [mapa](02-capacidades.md) define dependências diretas e a [matriz](03-rastreabilidade.md) define o critério de saída de cada fatia.

| Ordem | Onda | Mudança candidata | Capacidade | Recorte verificável | Pré-requisitos |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 | revisar-publicacao-do-portfolio | C20 | Conferir a demonstração, os dados e o histórico antes da publicação. | — |
| 2 | 1 | avaliar-regressoes-de-agendamento | C18 | Consolidar referências, divergências de catálogo e avaliação de tom sem fixar limiares arbitrários. | — |
| 3 | 1 | consultar-vagas-por-intervalo | C01 | Consultar um dia com grade e duração fornecidas. Separar a origem da grade real. | — |
| 4 | 1 | validar-restricoes-de-horario | C04 | Extrair e reconciliar exclusão pontual e limite de término com data fixa. | — |
| 5 | 2 | reservar-intervalo-sem-conflito | C02 | Validar o intervalo no commit e o recibo local. Sem envio externo. | C01 |
| 6 | 2 | ordenar-e-alternar-encaixes | C05 | Classificar opções e atender pedido de alternativas em um dia. | C01, C04 |
| 7 | 2 | rastrear-conversa-sintetica | C19 | Medir uma conversa sintética com tracing opcional e comparar custos estimados. | C18 |
| 8 | 3 | recuperar-recibo-por-request-id | C03 | Repetir a mesma reserva após perda de resposta e rejeitar fingerprint incompatível. | C02 |
| 9 | 3 | proteger-vagas-oferecidas | C06 | Bloquear até duas opções e preservar vencimento na reoferta. Validar escopo por dia. | C01, C05 |
| 10 | 3 | reconhecer-aceite-inequivoco | C07 | Verificar escolha clara e aceite único usando histórico confiável de teste. | C04, C05 |
| 11 | 3 | validar-resposta-e-fallback | C09 | Proteger fatos e exercitar falhas de cada chamada com transporte simulado. | C04, C05 |
| 12 | 4 | distinguir-duvida-e-autorizacao | C08 | Tratar dúvida, condição e retomada. Resolver Q47 antes de consolidar a regra. | C04, C07 |
| 13 | 4 | recuperar-conflito-de-vaga | C10 | Recuperar vaga perdida na leitura ou escrita e produzir pendência de conflito crítico. | C02, C06, C07 |
| 14 | 4 | buscar-dias-liberados | C11 | Limitar busca a datas autorizadas e testar sábado com relógio controlado. | C01, C04, C05 |
| 15 | 4 | receber-e-agrupar-mensagens | C12 | Receber e agrupar eventos sintéticos. Validar deduplicação antes de conectar o canal. | — |
| 16 | 4 | gerenciar-agenda-no-celular | C15 | Exercitar os cinco fluxos no navegador e conferir a agenda com a equipe. Migração real depende de aprovação. | C01, C02, C06 |
| 17 | 5 | vincular-aceite-a-oferta-valida | C13 | Vincular a escolha à identidade, entrega e validade. Resolver Q84 e a política de sessão. | C06, C07, C12 |
| 18 | 5 | transferir-conversa-para-equipe | C16 | Pausar a automação e expor a pendência à equipe, inclusive após takeover. | C12 |
| 19 | 6 | confirmar-reserva-no-whatsapp | C14 | Entregar recibo através de adaptador simulado e testar queda após envio. Liberar canal real só após validar as condições de ativação. | C02, C03, C09, C12, C13 |
| 20 | 6 | cancelar-reserva-pelo-whatsapp | C17 | Cancelar uma reserva identificada e validar a resposta de cortesia. | C12, C15 |
| 21 | 7 | validar-recuperacao-do-servico | C21 | Ensaiar recuperação de uma reserva confirmada após falha de serviço e rollback. Produção condicional. | C14, C15, C16 |

## Paralelismo e ordem de execução

- **Ondas 1 a 3** podem usar exclusivamente cenários locais. Uma vez fixado o contrato de disponibilidade, reserva e ranking avançam em paralelo. A escolha pode ser testada com histórico controlado enquanto se verifica o bloqueio. C18 acompanha as demais fatias. Repetir C20 antes da publicação.
- **Ondas 4 e 5** têm dependências por contrato, sem barreira global. C12 pode começar antes com eventos simulados, após decidir identidade e ordenação. C15 depende da validação com a equipe. C10 e C11 podem produzir uma decisão de encaminhamento antes de C16, mas a verificação de ponta a ponta exige a fila humana.
- **Onda 6** permite testar confirmação e cancelamento de forma independente. A conexão real depende de autorização, política de envio incerto e fluxo humano. A ativação depende da conferência da agenda e da equipe. O ensaio de C21 pode começar com fixtures antes do piloto. A implantação em produção é condicional.
- Uma mudança pode aproveitar comportamento existente. Se o critério já estiver demonstrado, documentar a evidência e limitar o trabalho à lacuna. Evitar reescrever módulos por convenção ou criar uma especificação por ADR.

## Decisões que impedem fechar contratos

| Decisão | Impacto | Trabalho que pode continuar |
| --- | --- | --- |
| Evidência de entrega, identidade e validade da oferta | C13 e C14. Sem isso não se pode autorizar reserva real pelo histórico. | C07 com dados controlados, C02 e C03 com pedidos sintéticos. |
| Fonte da agenda, migração e uso móvel | C01 real, C11, C15 e ativação de C14. | Consulta de intervalos e concorrência com fixtures. |
| Recusa, prazos, antecedência, sábado e retomada | C06, C08, C10, C11, C13. | Casos já definidos, incluindo HOLD-03 e limites explícitos. |
| Ordem, concorrência, intervenção humana e envio incerto | C12, C14, C16, C17. | Contratos de entrada e saída simulados, sem prometer entrega única. |
| Dados reais, autorização, aprovação de modelo e limites de operação | C14, C15, C17, C18, C19, C21. | Evals sintéticos, revisão de exemplos e ensaios de falhas. |

## Complexidade a adiar

O piloto tem volume esperado baixo e uma agenda. Um workflow explícito com estado persistido merece comparação com LangGraph quando houver requisitos concretos de interrupção e retomada. A preferência por LangGraph não define o mecanismo de exclusão entre instâncias. Separar serviços ou introduzir uma fila externa só quando o custo de coordenação resolver uma falha observada ou um requisito de operação.

Regras de grade, duração e oferta são estruturadas. Sem uma necessidade identificada de recuperar conhecimento textual, manter RAG fora do roteiro. O modelo já escolhe variantes aprovadas. Avaliar erros de interpretação e tom antes de introduzir outra chamada, juiz automático ou fine-tuning. A eventual integração externa depende da experiência da equipe no piloto.
