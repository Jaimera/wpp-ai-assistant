# Planejamento de arquitetura para especificação

**Ponto de partida.** Especificar primeiro as garantias verificáveis de agendamento local. A autorização de um aceite real pelo WhatsApp depende da evidência de entrega, da identidade do destinatário e da vigência da oferta.

| Documento | Conteúdo |
| --- | --- |
| [Análise](01-analise.md) | Fontes, fronteiras, requisitos, riscos e decisões pendentes. |
| [Mapa de capacidades](02-capacidades.md) | 21 fatias com objetivos, escopo, dependências, prioridades e paralelismo. |
| [Rastreabilidade](03-rastreabilidade.md) | 28 requisitos e intenções, critérios de aceite, estratégias de teste e Evals. |
| [Roteiro](04-roteiro.md) | 21 nomes candidatos a mudanças OpenSpec em sete ondas. |

O planejamento preserva o status dos ADRs. A [proposta C20](../../openspec/changes/revisar-publicacao-do-portfolio/proposal.md) inclui uma especificação em revisão. As tarefas seguem abertas. Nenhum ADR está aceito. O registro 0001 não tem status declarado. Os ADRs 0002 e 0003 permanecem Proposed. O roteiro é uma recomendação de ordem, não uma autorização de implementação.

**Primeira decisão bloqueante para o canal real.** Definir o que prova que o cliente recebeu a oferta quando a API aceitou o envio, mas a entrega ainda é desconhecida. Um bloqueio temporário por si só não comprova entrega. A especificação local pode avançar sem resolver esse ponto.
