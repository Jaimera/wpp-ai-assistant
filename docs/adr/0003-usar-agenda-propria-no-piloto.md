---
status: proposed
date: 2026-12-30
decision-makers: "Responsável pelo projeto"
consulted: "Equipe do piloto, com validação no celular pendente"
---

# Usar apenas a agenda própria no piloto

## Context and Problem Statement

O [ADR 0002](0002-centralizar-gravacoes-da-agenda.md) propõe que equipe e agente gravem pelo mesmo serviço. A equipe precisa consultar e editar a agenda pelo celular. Uma cópia externa desatualizada pode levar o profissional a atender no horário original após uma remarcação.

## Scope

O piloto cobre consulta de reservas e bloqueios, criação, remarcação e cancelamento pelo navegador do celular com conexão à internet. Google Calendar, notificações de agenda e uso offline ficam para depois do piloto. Os alertas de atendimento humano são uma decisão separada.

## Decision Drivers

- Permitir que os dois integrantes da equipe executem os cinco fluxos nos próprios celulares.
- Evitar divergências entre agendas e reduzir o custo operacional do piloto.
- Preservar a verificação de disponibilidade do serviço compartilhado.

## Alternatives Considered

1. **Agenda própria pelo navegador.** Uma única visão dos compromissos reduz a manutenção. Toda consulta depende da conexão e da disponibilidade do serviço.
2. **Cópia assíncrona no Google Calendar.** Facilita a consulta no aplicativo habitual. Exige autenticação externa, publicação persistente, retries e reconciliação. Uma atualização atrasada pode exibir o horário errado.
3. **Sincronização bidirecional.** Permite editar pela interface externa. Aumenta o custo de suporte e introduz gravações concorrentes fora do serviço compartilhado. Exigiria resolver conflitos e suspender confirmações afetadas.

## Decision Outcome

Propor a primeira opção. A equipe terá acesso direto à agenda que decide a disponibilidade. A integração externa fica adiada porque o piloto pode atender à necessidade de mobilidade pelo navegador, sujeito à validação com os dois usuários.

## Consequences

- A interface móvel passa a ser requisito para ativar o piloto. A equipe precisa validar os fluxos antes da migração.
- A operação dispensa credenciais, filas de sincronização e monitoramento de divergências com o Google Calendar.
- A equipe precisa consultar a agenda ativamente e ter conexão para operar.

## Guardrails

- Exibir o resultado confirmado pelo serviço antes de apresentar uma alteração como concluída.
- Atualizar a agenda após cada alteração e revalidar a disponibilidade na escrita, inclusive quando a tela estiver desatualizada.
- Manter a autorização da equipe e a proteção de bloqueios do ADR 0002 em todos os dispositivos.

## Failure Modes

| Falha | Resposta |
|---|---|
| Conexão perdida durante a gravação | Sinalizar resultado incerto e consultar a agenda ao reconectar antes de repetir a operação. |
| Tela antiga após alteração por outra pessoa | Rejeitar a operação conflitante, atualizar os dados e preservar o compromisso vigente. |
| Fluxo inviável no celular de um dos usuários | Manter o piloto desativado até corrigir e repetir a validação. |

## Fallback Strategy

Se o serviço estiver indisponível, aplicar o [procedimento do ADR 0002](0002-centralizar-gravacoes-da-agenda.md#fallback-strategy). Se apenas o celular perder a conexão, a equipe pode consultar o mesmo serviço em outro navegador conectado. Pedidos sem confirmação ficam pendentes.

## Implementation Plan

Plano condicionado à aprovação explícita e à definição da interface da equipe no ADR 0002.

1. Criar a interface responsiva em `frontend/` e usar o adaptador da equipe em `src/scheduling/adapters/http/`. Reutilizar os contratos de agenda em [booking-store.ts](../../src/scheduling/application/booking-store.ts). A seleção do framework fica para a decisão de frontend.
2. Exibir reservas e bloqueios e permitir criação, remarcação e cancelamento. Tratar falha de conexão e conflito na interface. Manter as regras de negócio no serviço.
3. Preservar a configuração de agenda do ADR 0002. A proposta dispensa dependências, credenciais e configuração de calendário externo. A migração manual segue o ADR 0002 após a validação móvel.
4. Executar os cenários de concorrência em [app.smoke.ts](../../src/smoke/app.smoke.ts) e validar os fluxos no navegador de cada integrante da equipe com dados de teste.

### Verification

- [ ] Os dois integrantes da equipe conseguem, cada um no próprio celular, consultar reservas, consultar bloqueios, criar, remarcar e cancelar um compromisso sem recorrer ao computador.
- [ ] Após uma remarcação, a consulta em outro celular mostra o novo horário e a vaga anterior fica disponível.
- [ ] Em `npm.cmd run smoke`, uma tentativa baseada em dados desatualizados preserva a reserva concorrente.
- [ ] Ao interromper a conexão após o envio de uma alteração, a interface sinaliza a incerteza e permite conferir o resultado antes de repetir.
- [ ] Os cinco fluxos funcionam sem credenciais do Google Calendar e sem permissões de notificação.

## Revisit Criteria

Reavaliar após o piloto se a equipe precisar de lembretes, acesso offline ou consulta pelo calendário do celular. Se a validação móvel falhar antes da estreia, revisar a interface e a viabilidade do piloto com a equipe.
