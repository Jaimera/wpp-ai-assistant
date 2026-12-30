# Design

## Context

O [roteiro](../../../docs/planning/04-roteiro.md) prioriza C20 sem pré-requisitos. A [matriz](../../../docs/planning/03-rastreabilidade.md) vincula C20 a R20. A [especificação](specs/revisao-de-publicacao/spec.md) distingue a escolha da demonstração antes do primeiro commit da revisão pessoal antes do primeiro push público.

Na elaboração da proposta, o repositório ainda não tinha commits. O [Git ignore](../../../.gitignore) exclui arquivos de ambiente, dados locais e artefatos de compilação, com exceção do exemplo de configuração. O [catálogo de Evals](../../../evals/README.md) inclui casos TypeScript e exemplos SQL. A planilha de acompanhamento é local. A existência dessas proteções e exemplos não comprova que o material selecionado está pronto para publicação.

### Relação com os ADRs

R20 não tem ADR diretamente associado. A consulta ao [índice](../../../docs/adr/README.md) delimita o que a demonstração pode afirmar sobre a arquitetura.

- [ADR 0001](../../../docs/adr/0001-registro-compartilhado-de-ofertas.md) — registro sem status declarado sobre ofertas compartilhadas. A revisão preserva a distinção entre histórico de teste e evidência de entrega.
- [ADR 0002](../../../docs/adr/0002-centralizar-gravacoes-da-agenda.md) — Proposed. A centralização da agenda e a migração dependem de validação da equipe. A demonstração não exige importar a agenda real.
- [ADR 0003](../../../docs/adr/0003-usar-agenda-propria-no-piloto.md) — Proposed. A agenda móvel e o adiamento da integração externa permanecem propostas. A revisão não exige credenciais de calendário.

## Goals / Non-Goals

**Objetivos**

- Produzir evidência local que permita ao responsável distinguir material examinado, pendências e confirmação pessoal.
- Tornar cada resultado verificável em um repositório descartável, sem acesso a contas externas.

**Fora de escopo**

- Alterar rotas, regras de reserva, prompts, provedores de IA ou Evals de agendamento.
- Instituir um gate de CI, um hook obrigatório, um serviço de varredura remoto ou uma política de retenção.
- Fazer commits, publicar, reescrever o histórico, rotacionar credenciais ou decidir se a demonstração é representativa em nome do responsável.

## Decisions

### Revisão local em duas fases

Usar uma conferência antes do primeiro commit e outra antes do primeiro push. Na primeira, delimitar a seleção de arquivos e conferir a versão preparada quando houver staging. Na segunda, identificar as referências escolhidas e os commits alcançáveis, inclusive arquivos removidos. Examinar somente a árvore atual perderia versões antigas. Examinar todas as referências locais poderia incluir material privado fora do push.

O resultado deve identificar fase, seleção e versão examinada. Um repositório sem commits permite a primeira conferência. A segunda fica pendente até existir histórico. Mudanças posteriores exigem nova conferência do material afetado.

### Combinar verificação técnica e julgamento humano

Usar verificações locais reproduzíveis para configuração, arquivos rastreados e histórico. Complementar com inspeção humana dos exemplos e artefatos, inclusive conteúdo de planilhas, SQL e logs. A inspeção manual isolada dificulta reproduzir o alcance da revisão. Uma verificação baseada apenas em padrões não consegue determinar se uma conversa corresponde a um cliente real.

O responsável confirma a origem sintética e a representatividade da demonstração. A revisão das rotas locais verifica como os exemplos descrevem o ambiente de teste. A exposição de endpoints em produção pertence a outra decisão.

### Evidência mínima e recuperação

Separar a cobertura técnica da conferência pessoal. Registrar a localização e a categoria de cada pendência, sem copiar trechos, valores ou dados do cliente. Um relatório com linhas completas facilitaria a investigação, mas criaria outro artefato sensível. Se a localização incluir informação privada, usar uma referência segura para a inspeção local.

Uma falha de leitura mantém o escopo incompleto. Depois da correção, conferir novamente a seleção e o histórico relevante. Se uma credencial continuar em uma versão alcançável, a exclusão na versão atual não resolve o achado.

## Risks / Trade-offs

- **Falso negativo** → conferir manualmente exemplos de origem incerta e distinguir ausência de achados de aprovação pessoal.
- **Falso positivo** → testar nomes de variáveis, valores fictícios e exemplos sintéticos ao lado de casos negativos.
- **Escopo desatualizado** → comparar a seleção e as referências com a evidência antes da decisão de publicar.
- **Vazamento no diagnóstico** → usar marcadores artificiais nos testes e verificar relatórios, saída de erro e logs.
- **Histórico incompleto** → indicar a lacuna e exigir nova inspeção quando o acesso estiver disponível.

## Verification

A [especificação](specs/revisao-de-publicacao/spec.md) define os cenários S01 a S15, identificadores locais desta mudança. O QA deve verificar cada cenário com dados fictícios, usando repositórios temporários e sem publicar. A aceitação exige comparar o material selecionado com a cobertura declarada, validar a ausência de conteúdo sensível nas saídas e distinguir conclusão técnica de confirmação pessoal.

Não há requisito de avaliação por IA para C20. A revisão depende de informação local e julgamento do responsável sobre a procedência dos exemplos. Enviar material para um modelo externo ampliaria a exposição. A avaliação de entendimento e tom pertence a C18.

## Migration Plan

A adoção começa com um ensaio em repositório descartável. A retirada do procedimento não exige migração de dados ou alteração da aplicação. Qualquer evidência incompleta ou desatualizada permanece insuficiente para a conferência pessoal.
