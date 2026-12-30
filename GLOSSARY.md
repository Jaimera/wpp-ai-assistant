# Agendamento da barbearia

O cliente negocia um horário com a equipe ou com o assistente. A agenda registra os compromissos do profissional.

## Linguagem

### Agenda e oferta

**Horário**:
Data e hora de início de um atendimento.

**Vaga**:
Intervalo da agenda de um profissional que começa no **Horário** proposto e tem a duração do serviço solicitado.

**Oferta**:
Proposta de uma ou duas **Vagas** apresentada a um cliente.

**Bloqueio**:
Indisponibilidade temporária de uma **Vaga** para outros clientes enquanto o destinatário da **Oferta** decide. Reapresentar a mesma **Vaga** ao mesmo cliente preserva o vencimento do **Bloqueio** vigente.
_Avoid_: Reserva

**Validade da oferta**:
Período em que o cliente pode aceitar uma **Vaga** da **Oferta**. Após o vencimento do **Bloqueio**, a **Vaga** pode ser ocupada por outro cliente mesmo durante esse período.

### Decisão do cliente

**Aceite**:
Autorização do cliente para reservar uma **Vaga** específica de uma **Oferta** válida. O contexto da conversa pode identificar a **Vaga** mesmo quando o cliente omite o **Horário**.
_Avoid_: Preferência

**Preferência**:
Indicação de que uma **Vaga** é mais conveniente para o cliente. Quando expressa uma escolha definitiva, a **Preferência** também constitui um **Aceite**.

**Recusa**:
Manifestação de que uma ou mais **Vagas** da **Oferta** não servem para o cliente.

### Reserva e confirmação

**Reserva**:
Compromisso de atendimento registrado na agenda de um profissional para um cliente, com início e término definidos.

**Conflito de reserva**:
Sobreposição total ou parcial entre a **Vaga** solicitada e uma **Reserva** existente do mesmo profissional. Dois atendimentos consecutivos podem compartilhar o instante de término de um e início do outro.

**Confirmação**:
Mensagem que informa ao cliente que a **Reserva** foi concluída.
_Avoid_: Aceite
